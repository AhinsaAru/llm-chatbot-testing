// Builds a chat-style prompt: the ShopBot instructions go in the system message
// and the customer's question goes in the user message.
const fs = require('fs');
const path = require('path');

function build(systemFile, vars) {
  const system = fs.readFileSync(path.join(__dirname, systemFile), 'utf8');
  return [
    { role: 'system', content: system },
    { role: 'user', content: vars.question },
  ];
}

module.exports = { build };