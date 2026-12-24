/// <reference path="../../data/types.d.ts" />

// The computer running this opens it as "localhost", which means nothing to a
// phone. Tell it, and only it, the address other devices can use.
routerAdd("GET", "/api/mh/address", (e) => {
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(e.request.host);
  return e.json(200, { url: local ? $os.getenv("PUBLIC_URL") : "" });
});

// Look up a group's name before joining, so people can see they have the right one.
routerAdd("GET", "/api/mh/groups/{code}", (e) => {
  const { findGroup } = require(`${__hooks}/lib.js`);
  const group = findGroup($app, e.request.pathValue("code"));
  return e.json(200, { name: group.getString("name") });
});

// Start a group. The person who starts it is its first member.
routerAdd("POST", "/api/mh/groups", (e) => {
  const { text, newGroup, newMember, publicGroup } = require(`${__hooks}/lib.js`);
  const body = e.requestInfo().body;
  const name = text(body.group, 60);
  if (!name) throw new BadRequestError("Give the group a name.");

  let group, member;
  $app.runInTransaction((tx) => {
    group = newGroup(tx, name);
    member = newMember(tx, group, body);
  });
  return $apis.recordAuthResponse(e, member, "", { group: publicGroup(group) });
});

// Join with a code. No email, no phone number, no password.
routerAdd("POST", "/api/mh/join", (e) => {
  const { findGroup, newMember, publicGroup } = require(`${__hooks}/lib.js`);
  const body = e.requestInfo().body;
  const group = findGroup($app, body.code);
  const member = newMember($app, group, body);
  return $apis.recordAuthResponse(e, member, "", { group: publicGroup(group) });
});

// Move a post along: help -> done, or back to open.
routerAdd("POST", "/api/mh/posts/{id}/{action}", (e) => {
  const action = e.request.pathValue("action");
  const me = e.auth.id;
  const myGroup = e.auth.getString("group");
  let result;

  $app.runInTransaction((tx) => {
    let post;
    try {
      post = tx.findRecordById("posts", e.request.pathValue("id"));
    } catch (_) {
      throw new NotFoundError("That post is gone.");
    }
    if (post.getString("group") !== myGroup) throw new NotFoundError("That post is gone.");

    const status = post.getString("status");
    const mine = post.getString("author") === me;
    const helping = post.getString("helper") === me;
    const count = (by) => {
      const group = tx.findRecordById("groups", myGroup);
      group.set("done", Math.max(0, group.getInt("done") + by));
      tx.save(group);
    };

    if (action === "help") {
      if (mine) throw new BadRequestError("This is your own post.");
      if (status !== "open" && !helping) throw new ApiError(409, "Someone is already helping.");
      if (status === "open") {
        post.set("status", "helping");
        post.set("helper", me);
      }
    } else if (action === "done") {
      if (!mine && !helping) throw new ForbiddenError("Only the two of you can close this.");
      if (status !== "done") {
        post.set("status", "done");
        count(1);
      }
    } else if (action === "reopen") {
      if (!mine && !helping) throw new ForbiddenError("Only the two of you can reopen this.");
      if (status === "done") count(-1);
      post.set("status", "open");
      post.set("helper", "");
    } else {
      throw new NotFoundError("Unknown action.");
    }

    tx.save(post);
    result = { id: post.id, status: post.getString("status"), helper: post.getString("helper") };
  });
  return e.json(200, result);
}, $apis.requireAuth("members"));

// Forget. Finished posts go after 30 days, unanswered ones after 60.
cronAdd("mh-forget", "17 3 * * *", () => {
  const before = (days) => new Date(Date.now() - days * 864e5).toISOString().replace("T", " ");
  const old = $app.findRecordsByFilter(
    "posts",
    "(status = 'done' && updated < {:done}) || (status != 'done' && updated < {:open})",
    "updated", 500, 0,
    { done: before(30), open: before(60) },
  );
  for (const post of old) $app.delete(post);
});
