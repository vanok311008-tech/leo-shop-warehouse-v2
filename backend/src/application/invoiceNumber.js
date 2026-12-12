const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const randomLetter = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];

function createInvoiceNumber(date = new Date()) {
  const timestamp = Math.floor(date.getTime() / 1000);
  return `INV-${timestamp}-${randomLetter()}${randomLetter()}`;
}

module.exports = { createInvoiceNumber };
