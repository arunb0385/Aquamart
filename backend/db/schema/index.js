//Loads every schema file in this folder.
const { fs, path } = require("@npm");

const models = {};
fs.readdirSync(__dirname).filter(file => file.endsWith(".js") && (file !== "index.js")).forEach(file => {
    models[path.basename(file, ".js")] = require(path.join(__dirname, file));
});

module.exports = models;
