/// <reference path="../../data/types.d.ts" />

// One photo per post, sent along when the post is made. "Protected" means the file itself
// follows the same rule as the post: only people in the group can open it.
migrate((app) => {
  const posts = app.findCollectionByNameOrId("posts");
  posts.fields.add(new FileField({ name: "photo", maxSelect: 1, maxSize: 2000000, mimeTypes: ["image/jpeg"], protected: true }));
  app.save(posts);
}, (app) => {
  const posts = app.findCollectionByNameOrId("posts");
  posts.fields.removeByName("photo");
  app.save(posts);
});
