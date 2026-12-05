const crypto = require("crypto");

// Cryptographically secure temporary password generator.
// 12 characters drawn from unambiguous mixed classes (upper, lower, digit).
// Symbols are excluded to keep the password easy to relay verbally/via UI.
// The plaintext exists only in memory and in the single API response that
// returns it — it is never stored, logged, or re-displayed.

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I, O
const LOWER = "abcdefghjkmnpqrstuvwxyz"; // no i, l, o
const DIGIT = "23456789"; // no 0, 1
const ALL = UPPER + LOWER + DIGIT;

const LENGTH = 12;

const pick = (charset) => charset[crypto.randomInt(charset.length)];

const generateTempPassword = () => {
  // Guarantee at least one character from each required class, then fill
  // the remainder from the full alphabet using a Fisher-Yates-style draw.
  const chars = [pick(UPPER), pick(LOWER), pick(DIGIT)];
  while (chars.length < LENGTH) {
    chars.push(pick(ALL));
  }
  // Cryptographically secure shuffle so class positions are not fixed.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

module.exports = { generateTempPassword };
