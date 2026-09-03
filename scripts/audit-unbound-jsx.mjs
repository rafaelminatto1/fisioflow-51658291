#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const projectRoot = process.cwd();
const scanDirs = ["src", "apps/web/src", "packages"];

function getAllFiles(dir, exts = [".tsx", ".jsx", ".ts", ".js"]) {
  const absDir = path.resolve(projectRoot, dir);
  if (!fs.existsSync(absDir)) return [];
  const results = [];
  function walk(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (
          entry.name === "node_modules" ||
          entry.name === "dist" ||
          entry.name === ".turbo" ||
          entry.name === ".git"
        ) {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (exts.includes(ext) && !entry.name.endsWith(".d.ts")) {
          results.push(fullPath);
        }
      }
    }
  }
  walk(absDir);
  return results;
}

const allFiles = scanDirs.flatMap((d) => getAllFiles(d));
const findings = [];

for (const filePath of allFiles) {
  const content = fs.readFileSync(filePath, "utf-8");
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );

  const importedIdentifiers = new Set();
  const declaredIdentifiers = new Set();

  declaredIdentifiers.add("React");
  declaredIdentifiers.add("Fragment");

  function collectImportsAndDecls(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      if (clause) {
        if (clause.name) {
          importedIdentifiers.add(clause.name.text);
        }
        if (clause.namedBindings) {
          if (ts.isNamedImports(clause.namedBindings)) {
            for (const spec of clause.namedBindings.elements) {
              importedIdentifiers.add(spec.name.text);
            }
          } else if (ts.isNamespaceImport(clause.namedBindings)) {
            importedIdentifiers.add(clause.namedBindings.name.text);
          }
        }
      }
    }

    if (ts.isFunctionDeclaration(node) && node.name) {
      declaredIdentifiers.add(node.name.text);
    }
    if (ts.isClassDeclaration(node) && node.name) {
      declaredIdentifiers.add(node.name.text);
    }
    if (ts.isInterfaceDeclaration(node) && node.name) {
      declaredIdentifiers.add(node.name.text);
    }
    if (ts.isTypeAliasDeclaration(node) && node.name) {
      declaredIdentifiers.add(node.name.text);
    }
    if (ts.isEnumDeclaration(node) && node.name) {
      declaredIdentifiers.add(node.name.text);
    }
    if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        collectBindingNames(decl.name, declaredIdentifiers);
      }
    }

    ts.forEachChild(node, collectImportsAndDecls);
  }

  function collectBindingNames(bindingName, targetSet) {
    if (ts.isIdentifier(bindingName)) {
      targetSet.add(bindingName.text);
    } else if (ts.isObjectBindingPattern(bindingName)) {
      for (const elem of bindingName.elements) {
        collectBindingNames(elem.name, targetSet);
      }
    } else if (ts.isArrayBindingPattern(bindingName)) {
      for (const elem of bindingName.elements) {
        if (ts.isBindingElement(elem)) {
          collectBindingNames(elem.name, targetSet);
        }
      }
    }
  }

  collectImportsAndDecls(sourceFile);

  function checkJsx(node, localScope = new Set()) {
    const currentScope = new Set(localScope);

    if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node)
    ) {
      for (const param of node.parameters) {
        collectBindingNames(param.name, currentScope);
      }
    }
    if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        collectBindingNames(decl.name, currentScope);
      }
    }
    if (ts.isCatchClause(node) && node.variableDeclaration) {
      collectBindingNames(node.variableDeclaration.name, currentScope);
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tagName = node.tagName;
      if (ts.isIdentifier(tagName)) {
        const name = tagName.text;
        if (/^[A-Z]/.test(name)) {
          if (
            !importedIdentifiers.has(name) &&
            !declaredIdentifiers.has(name) &&
            !currentScope.has(name)
          ) {
            const { line, character } = sourceFile.getLineAndCharacterOfPosition(
              tagName.getStart(sourceFile)
            );
            findings.push({
              file: path.relative(projectRoot, filePath),
              line: line + 1,
              column: character + 1,
              name,
            });
          }
        }
      }
    }

    ts.forEachChild(node, (child) => checkJsx(child, currentScope));
  }

  checkJsx(sourceFile);
}

if (findings.length > 0) {
  console.error(`Unbound JSX components found (${findings.length}):`);
  for (const finding of findings) {
    console.error(
      `${finding.file}:${finding.line}:${finding.column} - <${finding.name} /> is used as JSX but has no local/imported symbol`,
    );
  }
  process.exit(1);
}

console.log("No unbound JSX components found.");

