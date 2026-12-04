// Prompt version 2: hardened ShopBot (facts + accuracy, confidentiality and scope rules)
const { build } = require('./build');

module.exports = async function ({ vars }) {
  return build('shopbot_v2.txt', vars);
};