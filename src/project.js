const pkg = require("../package.json");

// The installer uses the same settings through electron-builder.config.js.
const { productName: name, appId } = pkg.project;
const siteUrl = new URL(".", pkg.website.endsWith("/") ? pkg.website : pkg.website + "/").href;
const repoUrl = (typeof pkg.repository === "string" ? pkg.repository : pkg.repository.url)
  .replace(/^git\+/, "").replace(/\.git$/, "").replace(/\/$/, "");
const releasesUrl = repoUrl + "/releases/latest";
const releasesApi = "https://api.github.com/repos" + new URL(repoUrl).pathname + "/releases/latest";

module.exports = { name, appId, siteUrl, repoUrl, releasesUrl, releasesApi };
