/// <reference path="../../data/types.d.ts" />

// Everything a group stores lives in these four tables. There is no price field,
// no email, no phone number and no address anywhere, on purpose.
migrate((app) => {
  const created = { name: "created", type: "autodate", onCreate: true };
  const updated = { name: "updated", type: "autodate", onCreate: true, onUpdate: true };

  const groups = new Collection({
    type: "base",
    name: "groups",
    fields: [
      { name: "name", type: "text", required: true, max: 60 },
      { name: "code", type: "text", required: true, pattern: "^[A-HJ-NP-Z2-9]{8}$" },
      { name: "done", type: "number", onlyInt: true, min: 0 },
      created,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_groups_code ON groups (code)"],
  });
  app.save(groups);

  // A member is a device, not an identity: joining creates one, leaving deletes it.
  const members = new Collection({
    type: "auth",
    name: "members",
    passwordAuth: { enabled: false },
    authToken: { duration: 31536000 }, // one year, renewed whenever the app opens
    fields: [
      { name: "email", type: "email", system: true, required: false },
      { name: "group", type: "relation", collectionId: groups.id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "name", type: "text", max: 30 },
      { name: "lang", type: "text", required: true, max: 8, pattern: "^[a-z]{2,3}(_[a-z]+)?$" },
      created,
    ],
    indexes: ["CREATE INDEX idx_members_group ON members (`group`)"],
  });
  app.save(members);

  const written = [
    { name: "author", type: "relation", collectionId: members.id, required: true, maxSelect: 1, cascadeDelete: true },
    { name: "lang", type: "text", required: true, max: 8 },
    { name: "body", type: "text", required: true, max: 500 },
    { name: "translations", type: "json", maxSize: 100000 },
  ];

  const posts = new Collection({
    type: "base",
    name: "posts",
    fields: [
      { name: "group", type: "relation", collectionId: groups.id, required: true, maxSelect: 1, cascadeDelete: true },
      ...written,
      { name: "kind", type: "select", required: true, maxSelect: 1, values: ["need", "offer"] },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["open", "helping", "done"] },
      { name: "helper", type: "relation", collectionId: members.id, maxSelect: 1, cascadeDelete: false },
      { name: "item", type: "text", max: 40 }, // what broke, filled in by the translator
      created,
      updated,
    ],
    indexes: ["CREATE INDEX idx_posts_group ON posts (`group`, created)"],
  });
  app.save(posts);

  const replies = new Collection({
    type: "base",
    name: "replies",
    fields: [
      { name: "post", type: "relation", collectionId: posts.id, required: true, maxSelect: 1, cascadeDelete: true },
      ...written,
      created,
    ],
    indexes: ["CREATE INDEX idx_replies_post ON replies (post, created)"],
  });
  app.save(replies);

  // Rules last, because they refer to fields on tables created above.
  // `null` means "only through our own routes in server/hooks".
  const sameGroup = "group = @request.auth.group";
  const honest = "author = @request.auth.id && @request.body.translations:isset = false";

  groups.listRule = groups.viewRule = "id = @request.auth.group";
  app.save(groups);

  members.listRule = members.viewRule = sameGroup;
  members.createRule = null;
  members.updateRule = "id = @request.auth.id && @request.body.group:isset = false";
  members.deleteRule = "id = @request.auth.id";
  app.save(members);

  posts.listRule = posts.viewRule = sameGroup;
  posts.createRule = `@request.auth.id != "" && ${sameGroup} && ${honest} && status = "open" && helper = "" && @request.body.item:isset = false`;
  posts.updateRule = null;
  posts.deleteRule = "author = @request.auth.id";
  app.save(posts);

  replies.listRule = replies.viewRule = "post.group = @request.auth.group";
  replies.createRule = `@request.auth.id != "" && post.group = @request.auth.group && ${honest}`;
  replies.updateRule = null;
  replies.deleteRule = "author = @request.auth.id";
  app.save(replies);

  const settings = app.settings();
  settings.meta.appName = "Many Hands";
  settings.logs.maxDays = 1;
  settings.logs.logIP = false;
  settings.rateLimits.enabled = true;
  settings.rateLimits.rules = [
    // Behind a tunnel everyone shares one address, so these leave room for a full
    // hall joining at once. Guessing a code at this speed would take thousands of years.
    { label: "*:auth", audience: "", duration: 3, maxRequests: 2 },
    { label: "POST /api/mh/join", audience: "", duration: 60, maxRequests: 300 },
    { label: "GET /api/mh/groups/", audience: "", duration: 60, maxRequests: 600 },
    { label: "POST /api/mh/groups", audience: "", duration: 60, maxRequests: 60 },
    { label: "/api/", audience: "", duration: 10, maxRequests: 2000 },
  ];
  app.save(settings);
}, (app) => {
  for (const name of ["replies", "posts", "members", "groups"]) {
    app.delete(app.findCollectionByNameOrId(name));
  }
});
