// Shared helpers. PocketBase runs each handler in its own sandbox, so handlers
// load this file with require() instead of closing over it.

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1

const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

const cleanCode = (value) => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

function findGroup(app, rawCode) {
  const code = cleanCode(rawCode);
  if (code.length !== 8) throw new NotFoundError("No group has that code.");
  try {
    return app.findFirstRecordByData("groups", "code", code);
  } catch (_) {
    throw new NotFoundError("No group has that code.");
  }
}

function newGroup(app, name) {
  const group = new Record(app.findCollectionByNameOrId("groups"));
  group.set("name", name);
  group.set("code", $security.randomStringWithAlphabet(8, CODE_LETTERS));
  app.save(group);
  return group;
}

function newMember(app, group, body) {
  const member = new Record(app.findCollectionByNameOrId("members"));
  member.set("group", group.id);
  member.set("name", text(body.name, 30));
  member.set("lang", text(body.lang, 8) || "en");
  member.setRandomPassword(); // never used: the device keeps a token instead
  app.save(member);
  return member;
}

const publicGroup = (group) => ({ id: group.id, name: group.getString("name"), code: group.getString("code"), done: group.getInt("done") });

module.exports = { text, cleanCode, findGroup, newGroup, newMember, publicGroup };
