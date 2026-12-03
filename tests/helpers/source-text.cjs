"use strict";

function compactSource(source) {
  return compactCode(String(source), 0, false).output.replace(/\(([A-Za-z_$][\w$]*)\)=>/g, "$1=>");
}

function compactCode(source, start, stopAtBrace) {
  let output = "";
  let index = start;
  let previous = "";
  let pendingSpace = false;
  let braceDepth = 0;
  const isWord = (character) => Boolean(character && /[\w$]/.test(character));

  while (index < source.length) {
    const character = source[index];

    if (stopAtBrace && character === "}" && braceDepth === 0) return { output, index };
    if (/\s/.test(character)) {
      pendingSpace = true;
      index += 1;
      continue;
    }

    if (pendingSpace && isWord(previous) && isWord(character)) output += " ";
    pendingSpace = false;

    if (character === ",") {
      let next = index + 1;
      while (/\s/.test(source[next] || "")) next += 1;
      if (source[next] === ")" || source[next] === "]" || source[next] === "}") {
        index += 1;
        continue;
      }
    }

    if (character === "'" || character === '"') {
      const token = readQuoted(source, index, character);
      output += token.text;
      previous = token.text.at(-1) || previous;
      index = token.index;
      continue;
    }

    if (character === "`") {
      const token = compactTemplate(source, index);
      output += token.text;
      previous = token.text.at(-1) || previous;
      index = token.index;
      continue;
    }

    if (character === "/" && source[index + 1] === "/") {
      const token = readLineComment(source, index);
      output += token.text;
      previous = token.text.at(-1) || previous;
      index = token.index;
      continue;
    }

    if (character === "/" && source[index + 1] === "*") {
      const token = readBlockComment(source, index);
      output += token.text;
      previous = token.text.at(-1) || previous;
      index = token.index;
      continue;
    }

    if (character === "/" && canStartRegex(output)) {
      const token = readRegex(source, index);
      output += token.text;
      previous = token.text.at(-1) || previous;
      index = token.index;
      continue;
    }

    if (stopAtBrace && character === "{") braceDepth += 1;
    if (stopAtBrace && character === "}") braceDepth -= 1;
    output += character;
    previous = character;
    index += 1;
  }

  return { output, index };
}

function compactTemplate(source, start) {
  let text = "`";
  let index = start + 1;

  while (index < source.length) {
    const character = source[index];
    if (character === "\\") {
      text += source.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (character === "`") return { text: text + "`", index: index + 1 };
    if (character === "$" && source[index + 1] === "{") {
      text += "${";
      const expression = compactCode(source, index + 2, true);
      text += expression.output;
      index = expression.index;
      if (source[index] === "}") {
        text += "}";
        index += 1;
      }
      continue;
    }
    text += character;
    index += 1;
  }

  return { text, index };
}

function readQuoted(source, start, quote) {
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source[index] === quote) {
      index += 1;
      break;
    }
    index += 1;
  }
  return { text: source.slice(start, index), index };
}

function readLineComment(source, start) {
  let index = start + 2;
  while (index < source.length && source[index] !== "\n" && source[index] !== "\r") index += 1;
  return { text: source.slice(start, index), index };
}

function readBlockComment(source, start) {
  const end = source.indexOf("*/", start + 2);
  const index = end < 0 ? source.length : end + 2;
  return { text: source.slice(start, index), index };
}

function readRegex(source, start) {
  let index = start + 1;
  let inClass = false;
  while (index < source.length) {
    const character = source[index];
    if (character === "\\") {
      index += 2;
      continue;
    }
    if (character === "[") inClass = true;
    if (character === "]") inClass = false;
    if (character === "/" && !inClass) {
      index += 1;
      while (/[a-z]/i.test(source[index] || "")) index += 1;
      break;
    }
    index += 1;
  }
  return { text: source.slice(start, index), index };
}

function canStartRegex(output) {
  const tail = output.trimEnd();
  return !tail || /(?:[=(:,;!&|?{}[\]]|=>|\b(?:return|throw|case|yield|await))$/.test(tail);
}

function compactCss(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\b0\.(\d+)/g, ".$1")
    .replace(/\s*([{}:;,>])\s*/g, "$1")
    .replace(/@media\s+\(/g, "@media(")
    .replace(/\[([-\w]+)=["']([-\w]+)["']\]/g, "[$1=$2]")
    .replace(/\b0\.(\d+)s\b/g, ".$1s")
    .replace(/(-n)\s*\+\s*(\d+)/g, "$1+$2")
    .replace(/\s*!important/g, "!important")
    .replace(/;}/g, "}")
    .replace(/:root(?=\[|\{)/g, "\n:root")
    .trim();
}

module.exports = { compactSource, compactCss };
