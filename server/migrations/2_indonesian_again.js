/// <reference path="../../data/types.d.ts" />

// The free translator got better at everyday Indonesian. This forgets the translations from
// before, once, and the translator fills in whatever is missing as soon as it starts. What
// people wrote is not touched.
migrate((app) => {
  app.db().newQuery("UPDATE posts SET translations = NULL, item = '' WHERE lang = 'id'").execute();
  app.db().newQuery("UPDATE replies SET translations = NULL WHERE lang = 'id'").execute();
}, () => {});
