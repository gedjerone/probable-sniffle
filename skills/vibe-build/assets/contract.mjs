import {execFileSync} from "node:child_process"
import {writeFileSync} from "node:fs"
import {join} from "node:path"
const schema=execFileSync("uv",["run","--locked","python","main.py"],{cwd:"api",maxBuffer:16777216})
JSON.parse(schema)
writeFileSync("openapi.json",schema)
execFileSync(process.execPath,[join("node_modules","openapi-typescript","bin","cli.js"),"../openapi.json","-o","lib/contract.ts"],{cwd:"web",stdio:"inherit"})
