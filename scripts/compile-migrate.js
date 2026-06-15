const fs = require('fs')
const ts = require('typescript')

const source = fs.readFileSync('./scripts/migrate-libsql.ts', 'utf-8')
const result = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
})
fs.writeFileSync('./scripts/migrate-libsql.js', result.outputText)
console.log('Compiled scripts/migrate-libsql.ts -> scripts/migrate-libsql.js')
