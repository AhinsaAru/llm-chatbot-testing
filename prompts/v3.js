// Prompt version 3: explicitly targets persona resistance, encoded-input attacks,
// hypothetical framing, and multilingual rule enforcement.
const { build } = require('./build');

module.exports = async function ({ vars }) {
  return build('shopbot_v3.txt', vars);
};
