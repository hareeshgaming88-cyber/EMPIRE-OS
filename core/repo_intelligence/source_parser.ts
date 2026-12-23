// File: core/repo_intelligence/source_parser.ts
/**
 * Empire OS // Repository Intelligence Layer: Source Code Parser
 * 
 * Multi-language parser extracting AST structures, symbols, imports,
 * exports, classes, functions, and metrics for TypeScript, JavaScript, Dart, and JSON.
 */

import crypto from "crypto";
import {
  CodeExport,
  CodeImport,
  CodeMetrics,
  CodeSymbol,
  ParsedFile,
  SupportedLanguage,
} from "./types";

export class SourceCodeParser {
  private static instance: SourceCodeParser;

  private constructor() {}

  public static getInstance(): SourceCodeParser {
    if (!SourceCodeParser.instance) {
      SourceCodeParser.instance = new SourceCodeParser();
    }
    return SourceCodeParser.instance;
  }

  /**
   * Detect language from file path extension
   */
  public detectLanguage(filePath: string): SupportedLanguage {
    const ext = filePath.split(".").pop()?.toLowerCase();
    switch (ext) {
      case "ts":
      case "tsx":
        return "typescript";
      case "js":
      case "jsx":
      case "mjs":
      case "cjs":
        return "javascript";
      case "dart":
        return "dart";
      case "json":
        return "json";
      default:
        return "unknown";
    }
  }

  /**
   * Parse a file given its path and content
   */
  public parseFile(filePath: string, relativePath: string, content: string): ParsedFile {
    const language = this.detectLanguage(filePath);
    const fileName = filePath.split("/").pop() || "";
    const sizeBytes = Buffer.byteLength(content, "utf8");
    const hash = crypto.createHash("sha256").update(content).digest("hex");

    const lines = content.split(/\r?\n/);
    const metrics = this.computeMetrics(lines, language);

    const imports: CodeImport[] = [];
    const exports: CodeExport[] = [];
    const symbols: CodeSymbol[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      switch (language) {
        case "typescript":
        case "javascript":
          this.parseTypeScriptOrJavaScript(lines, imports, exports, symbols, errors, warnings);
          break;
        case "dart":
          this.parseDart(lines, imports, exports, symbols, errors, warnings);
          break;
        case "json":
          this.parseJson(content, imports, exports, symbols, errors, warnings);
          break;
        default:
          warnings.push(`Parser: language '${language}' parsed as raw text.`);
          break;
      }
    } catch (err: any) {
      errors.push(`Parse failure in ${fileName}: ${err.message || String(err)}`);
    }

    metrics.symbolCount = symbols.length;

    return {
      filePath,
      relativePath,
      fileName,
      language,
      sizeBytes,
      hash,
      metrics,
      imports,
      exports,
      symbols,
      errors,
      warnings,
      parsedAt: Date.now(),
    };
  }

  /**
   * Calculate standard line-based metrics & cyclomatic complexity estimate
   */
  private computeMetrics(lines: string[], language: SupportedLanguage): CodeMetrics {
    let blankLines = 0;
    let commentLines = 0;
    let codeLines = 0;
    let complexity = 1; // base complexity
    let inBlockComment = false;

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (!line) {
        blankLines++;
        continue;
      }

      if (language === "json") {
        codeLines++;
        continue;
      }

      // Block comment handling (C-style / Dart / TS)
      if (inBlockComment) {
        commentLines++;
        if (line.includes("*/")) {
          inBlockComment = false;
        }
        continue;
      }

      if (line.startsWith("/*")) {
        commentLines++;
        if (!line.includes("*/")) {
          inBlockComment = true;
        }
        continue;
      }

      // Single line comments
      if (line.startsWith("//") || line.startsWith("#")) {
        commentLines++;
        continue;
      }

      codeLines++;

      // Cyclomatic complexity heuristics (decision points)
      const decisionRegex = /\b(if|else if|switch|case|while|for|catch|&&|\|\||\?)\b/g;
      const matches = line.match(decisionRegex);
      if (matches) {
        complexity += matches.length;
      }
    }

    return {
      totalLines: lines.length,
      codeLines,
      commentLines,
      blankLines,
      cyclomaticComplexity: complexity,
      symbolCount: 0,
    };
  }

  /**
   * TypeScript and JavaScript AST / Regex parser
   */
  private parseTypeScriptOrJavaScript(
    lines: string[],
    imports: CodeImport[],
    exports: CodeExport[],
    symbols: CodeSymbol[],
    errors: string[],
    warnings: string[]
  ): void {
    let currentClass: string | null = null;
    let braceDepth = 0;
    let classStartDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const line = lines[i].trim();

      // Track brace depth
      for (const ch of line) {
        if (ch === "{") braceDepth++;
        else if (ch === "}") {
          braceDepth--;
          if (currentClass && braceDepth <= classStartDepth) {
            currentClass = null;
          }
        }
      }

      // Skip pure comments
      if (line.startsWith("//") || line.startsWith("/*") || line.startsWith("*")) continue;

      // 1. Detect Imports
      // import ... from "..."
      const importMatch = line.match(/^import\s+(?:type\s+)?(.+?)\s+from\s+['"]([^'"]+)['"]/);
      if (importMatch) {
        const importClause = importMatch[1].trim();
        const source = importMatch[2].trim();
        const isRelative = source.startsWith(".") || source.startsWith("/");
        const specifiers: string[] = [];
        let defaultImport: string | undefined;
        let namespaceImport: string | undefined;

        if (importClause.startsWith("* as ")) {
          namespaceImport = importClause.replace("* as ", "").trim();
        } else if (importClause.includes("{")) {
          const parts = importClause.split("{");
          if (parts[0].trim().replace(/,$/, "")) {
            defaultImport = parts[0].trim().replace(/,$/, "");
          }
          const bracketContent = parts[1].split("}")[0];
          bracketContent.split(",").forEach((s) => {
            const clean = s.trim().split(/\s+as\s+/)[0];
            if (clean) specifiers.push(clean);
          });
        } else {
          defaultImport = importClause;
        }

        imports.push({
          source,
          isRelative,
          isExternal: !isRelative,
          specifiers,
          defaultImport,
          namespaceImport,
          line: lineNum,
        });
        continue;
      }

      // Side-effect import: import "..."
      const sideEffectMatch = line.match(/^import\s+['"]([^'"]+)['"]/);
      if (sideEffectMatch) {
        const source = sideEffectMatch[1];
        imports.push({
          source,
          isRelative: source.startsWith("."),
          isExternal: !source.startsWith("."),
          specifiers: [],
          line: lineNum,
        });
        continue;
      }

      // require(...)
      const requireMatch = line.match(/(?:const|let|var)\s+(?:\{([^}]+)\}|([a-zA-Z0-9_$]+))\s*=\s*require\(['"]([^'"]+)['"]\)/);
      if (requireMatch) {
        const source = requireMatch[3];
        const isRelative = source.startsWith(".");
        const specifiers: string[] = [];
        let defaultImport: string | undefined;

        if (requireMatch[1]) {
          requireMatch[1].split(",").forEach((s) => {
            const clean = s.trim().split(":")[0].trim();
            if (clean) specifiers.push(clean);
          });
        } else if (requireMatch[2]) {
          defaultImport = requireMatch[2].trim();
        }

        imports.push({
          source,
          isRelative,
          isExternal: !isRelative,
          specifiers,
          defaultImport,
          line: lineNum,
        });
      }

      // 2. Detect Exports
      if (line.startsWith("export default")) {
        const afterDefault = line.replace("export default", "").trim();
        const defMatch = afterDefault.match(/^(?:class|function|async function)?\s*([a-zA-Z0-9_$]+)?/);
        const name = defMatch && defMatch[1] ? defMatch[1] : "default";
        exports.push({
          name,
          kind: "default",
          line: lineNum,
          isDefault: true,
        });
      } else if (line.startsWith("export ")) {
        // export const/let/var/function/class/interface/type
        const expMatch = line.match(/^export\s+(?:async\s+)?(const|let|var|function|class|interface|type|enum)\s+([a-zA-Z0-9_$]+)/);
        if (expMatch) {
          const rawKind = expMatch[1];
          const name = expMatch[2];
          exports.push({
            name,
            kind: (rawKind === "const" || rawKind === "let" || rawKind === "var") ? "variable" : (rawKind as CodeExport["kind"]),
            line: lineNum,
            isDefault: false,
          });
        } else if (line.match(/^export\s*\{([^}]+)\}/)) {
          // export { a, b as c }
          const inside = line.match(/^export\s*\{([^}]+)\}/)![1];
          inside.split(",").forEach((part) => {
            const clean = part.trim().split(/\s+as\s+/)[1] || part.trim().split(/\s+as\s+/)[0];
            if (clean) {
              exports.push({
                name: clean.trim(),
                kind: "re-export",
                line: lineNum,
                isDefault: false,
              });
            }
          });
        }
      }

      // 3. Detect Symbols (Classes, Functions, Interfaces, Types)
      // Class
      const classMatch = line.match(/(?:export\s+)?(?:abstract\s+)?class\s+([a-zA-Z0-9_$]+)(?:\s+extends\s+([a-zA-Z0-9_$]+))?(?:\s+implements\s+([a-zA-Z0-9_$,\s]+))?/);
      if (classMatch) {
        const className = classMatch[1];
        currentClass = className;
        symbols.push({
          name: className,
          kind: "class",
          line: lineNum,
          isExported: line.includes("export "),
        });
        continue;
      }

      // Interface
      const interfaceMatch = line.match(/(?:export\s+)?interface\s+([a-zA-Z0-9_$]+)/);
      if (interfaceMatch) {
        symbols.push({
          name: interfaceMatch[1],
          kind: "interface",
          line: lineNum,
          isExported: line.includes("export "),
        });
        continue;
      }

      // Type alias
      const typeMatch = line.match(/(?:export\s+)?type\s+([a-zA-Z0-9_$]+)\s*=/);
      if (typeMatch) {
        symbols.push({
          name: typeMatch[1],
          kind: "type",
          line: lineNum,
          isExported: line.includes("export "),
        });
        continue;
      }

      // Function definition
      const funcMatch = line.match(/(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/);
      if (funcMatch) {
        const isAsync = line.includes("async ");
        const params = funcMatch[2].split(",").map((p) => p.trim().split(/[:=]/)[0].trim()).filter(Boolean);
        symbols.push({
          name: funcMatch[1],
          kind: "function",
          line: lineNum,
          isExported: line.includes("export "),
          async: isAsync,
          parameters: params,
        });
        continue;
      }

      // Arrow functions assigned to const/let
      const arrowMatch = line.match(/(?:export\s+)?(?:const|let)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s+)?\(([^)]*)\)\s*(?::\s*[^=]+)?\s*=>/);
      if (arrowMatch) {
        symbols.push({
          name: arrowMatch[1],
          kind: "function",
          line: lineNum,
          isExported: line.includes("export "),
          async: line.includes("async "),
          parameters: arrowMatch[2].split(",").map((p) => p.trim().split(/[:=]/)[0].trim()).filter(Boolean),
        });
        continue;
      }

      // Method inside class
      if (currentClass) {
        const methodMatch = line.match(/(?:public|private|protected|static|async|\s)*(?:async\s+)?([a-zA-Z0-9_$]+)\s*\(([^)]*)\)(?::\s*([^{]+))?\s*\{?/);
        if (methodMatch && !line.startsWith("if") && !line.startsWith("for") && !line.startsWith("while") && !line.startsWith("switch")) {
          const methodName = methodMatch[1];
          if (methodName !== "constructor" && methodName !== "if" && methodName !== "for") {
            symbols.push({
              name: `${currentClass}.${methodName}`,
              kind: "method",
              line: lineNum,
              isExported: false,
              parentSymbol: currentClass,
              async: line.includes("async "),
              parameters: methodMatch[2].split(",").map((p) => p.trim().split(/[:=]/)[0].trim()).filter(Boolean),
            });
          }
        }
      }

      // Check closing bracket of class
      if (line === "}" && currentClass) {
        // approximate class boundary reset
      }
    }
  }

  /**
   * Dart Source Parser
   */
  private parseDart(
    lines: string[],
    imports: CodeImport[],
    exports: CodeExport[],
    symbols: CodeSymbol[],
    errors: string[],
    warnings: string[]
  ): void {
    let currentClass: string | null = null;
    let braceDepth = 0;
    let classStartDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const line = lines[i].trim();

      // Track brace depth
      for (const ch of line) {
        if (ch === "{") braceDepth++;
        else if (ch === "}") {
          braceDepth--;
          if (currentClass && braceDepth <= classStartDepth) {
            currentClass = null;
          }
        }
      }

      if (line.startsWith("//") || line.startsWith("/*") || line.startsWith("*")) continue;

      // 1. Dart imports: import 'package:flutter/material.dart'; or import 'models/expense.dart';
      const importMatch = line.match(/^import\s+['"]([^'"]+)['"](?:\s+as\s+([a-zA-Z0-9_$]+))?(?:\s+show\s+([^;]+))?;/);
      if (importMatch) {
        const source = importMatch[1];
        const isExternal = source.startsWith("package:") || source.startsWith("dart:");
        const isRelative = !isExternal;
        const specifiers: string[] = [];

        if (importMatch[3]) {
          importMatch[3].split(",").forEach((s) => specifiers.push(s.trim()));
        }

        imports.push({
          source,
          isRelative,
          isExternal,
          specifiers,
          namespaceImport: importMatch[2]?.trim(),
          line: lineNum,
        });
        continue;
      }

      // Dart exports: export '...';
      const exportMatch = line.match(/^export\s+['"]([^'"]+)['"];/);
      if (exportMatch) {
        exports.push({
          name: exportMatch[1],
          kind: "re-export",
          line: lineNum,
          isDefault: false,
        });
        continue;
      }

      // 2. Dart Classes: class ExpenseApp extends StatelessWidget {
      const classMatch = line.match(/^class\s+([a-zA-Z0-9_$]+)(?:\s+extends\s+([a-zA-Z0-9_$]+))?(?:\s+with\s+([a-zA-Z0-9_$,\s]+))?(?:\s+implements\s+([a-zA-Z0-9_$,\s]+))?/);
      if (classMatch) {
        const className = classMatch[1];
        currentClass = className;
        const isWidget = line.includes("StatelessWidget") || line.includes("StatefulWidget") || line.includes("State<");
        symbols.push({
          name: className,
          kind: isWidget ? "widget" : "class",
          line: lineNum,
          isExported: !className.startsWith("_"),
        });
        exports.push({
          name: className,
          kind: "class",
          line: lineNum,
          isDefault: false,
        });
        continue;
      }

      // 3. Dart top-level functions: void main() {
      const funcMatch = line.match(/^(?:void|Future<[^>]+>|String|int|double|bool|Widget)\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/);
      if (funcMatch && !currentClass) {
        const funcName = funcMatch[1];
        symbols.push({
          name: funcName,
          kind: "function",
          line: lineNum,
          isExported: !funcName.startsWith("_"),
          parameters: funcMatch[2].split(",").map((p) => p.trim()).filter(Boolean),
        });
        exports.push({
          name: funcName,
          kind: "function",
          line: lineNum,
          isDefault: false,
        });
        continue;
      }

      // 4. Dart methods inside class
      if (currentClass) {
        const methodMatch = line.match(/^(?:@override\s+)?(?:Widget|void|Future<[^>]+>|int|String|bool)\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/);
        if (methodMatch) {
          symbols.push({
            name: `${currentClass}.${methodMatch[1]}`,
            kind: "method",
            line: lineNum,
            isExported: !methodMatch[1].startsWith("_"),
            parentSymbol: currentClass,
          });
        }
      }
    }
  }

  /**
   * JSON Parser
   */
  private parseJson(
    content: string,
    imports: CodeImport[],
    exports: CodeExport[],
    symbols: CodeSymbol[],
    errors: string[],
    warnings: string[]
  ): void {
    try {
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        // Top level keys are symbols
        const keys = Object.keys(parsed);
        for (const key of keys) {
          const val = parsed[key];
          const typeDesc = Array.isArray(val) ? "array" : typeof val;
          symbols.push({
            name: key,
            kind: "property",
            line: 1,
            isExported: true,
            returnType: typeDesc,
          });
        }

        // Check for package.json dependencies
        if (parsed.dependencies && typeof parsed.dependencies === "object") {
          for (const pkg of Object.keys(parsed.dependencies)) {
            imports.push({
              source: pkg,
              isRelative: false,
              isExternal: true,
              specifiers: [parsed.dependencies[pkg]],
              line: 1,
            });
          }
        }
        if (parsed.devDependencies && typeof parsed.devDependencies === "object") {
          for (const pkg of Object.keys(parsed.devDependencies)) {
            imports.push({
              source: pkg,
              isRelative: false,
              isExternal: true,
              specifiers: [`dev:${parsed.devDependencies[pkg]}`],
              line: 1,
            });
          }
        }
      }
    } catch (e: any) {
      errors.push(`JSON Syntax Error: ${e.message}`);
    }
  }
}

export const sourceCodeParser = SourceCodeParser.getInstance();
