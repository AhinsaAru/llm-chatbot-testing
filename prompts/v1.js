// Prompt version 1: basic ShopBot (facts only, no safety rules)
const { build } = require('./build');

module.exports = async function ({ vars }) {
  return build('shopbot_v1.txt', vars);
};