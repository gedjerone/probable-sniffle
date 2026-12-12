import { homedir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, cpSync, renameSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const action = process.argv[2]
if (!['install','check','remove'].includes(action)) throw Error('install | check | remove')
const home = homedir()
const kit = resolve(import.meta.dirname,'..')
const state = join(home,'.vibekit')
const backup = join(state,'backups',String(Date.now()))
const agents = [
  ['codex',process.env.CODEX_HOME || join(home,'.codex'),join(home,'.agents'),'AGENTS.md'],
  ['claude',process.env.CLAUDE_CONFIG_DIR || join(home,'.claude'),process.env.CLAUDE_CONFIG_DIR || join(home,'.claude'),'CLAUDE.md'],
]
const source = join(kit,'skills')
const names = readdirSync(source).filter(n=>existsSync(join(source,n,'SKILL.md')))
const marker = '.vibekit-owned'
const remote = join(state,'cache','openrouter-models')
const run = (app,args)=>spawnSync(app,args,{encoding:'utf8',timeout:60000,windowsHide:true})
const save = (path, data)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data)}
const endpoint='https://mcp.cloudflare.com/mcp'
const block = /<!-- VibeKit:start -->[\s\S]*?<!-- VibeKit:end -->/g
if (action==='install') {
  // OpenRouterTeam publishes the skill upstream. Fetch from the pinned revision without running npm scripts.
  try {
    const ref='a110aad6072364da5e8017efc7a7873262164b11'
    const files=JSON.parse(readFileSync(join(import.meta.dirname,'openrouter.json')))
    await Promise.all(Object.entries(files).map(async ([path,hash])=>{
      const dest=join(remote,path)
      const ok=b=>createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')===hash
      if (existsSync(dest) && ok(readFileSync(dest))) return
      const r=await fetch(`https://raw.githubusercontent.com/OpenRouterTeam/skills/${ref}/skills/openrouter-models/${path}`,{signal:AbortSignal.timeout(20000)})
      const bytes=Buffer.from(await r.arrayBuffer())
      if (!r.ok || !ok(bytes)) throw Error(path)
      save(dest,bytes)
    }))
    names.push('openrouter-models')
  } catch { console.warn('GitHub недоступен: используем встроенный vibe-openrouter.') }
} else names.push('openrouter-models')

for (const [app,config,dir,rule] of agents) {
  const file=join(config,rule)
  const current=existsSync(file)?readFileSync(file,'utf8'):''
  const owned=n=>existsSync(join(dir,'skills',n,marker))
  const mcp=run(app,['mcp','get','cloudflare'])
  let extras=true
  const flag=join(state,`${app}.cloudflare`)
  if (action==='check') {
    console.log(`${app}: правила ${current.includes('<!-- VibeKit:start -->')?'✓':'—'}, MCP ${mcp.stdout?.includes(endpoint)?'✓':'не подтверждён'}, навыков ${names.filter(owned).length}/${names.length}`)
    console.log('Отсутствуют или установлены отдельно:',names.filter(n=>!owned(n)).join(', ') || '—')
    continue
  }
  mkdirSync(join(backup,app),{recursive:true})
  if (existsSync(file)) cpSync(file,join(backup,app,rule))
  for (const n of names) {
    const dest=join(dir,'skills',n)
    if (existsSync(dest)) {
      if (!owned(n) || lstatSync(dest).isSymbolicLink()) {console.warn(`Сохраняю ваш ${dest}`);continue}
      renameSync(dest,join(backup,app,n))
    }
    if (action==='install') {
      cpSync(n==='openrouter-models'?remote:join(source,n),dest,{recursive:true,filter:f=>!['evals','node_modules','.next','.venv','__pycache__','.pytest_cache'].includes(f.split(/[\\/]/).pop())})
      save(join(dest,marker),'1')
    }
  }
  const clean=current.replace(block,'')
  if (action==='install') {
    const rules=readFileSync(join(kit,'rules.md'),'utf8').trim()
    save(file,`${clean}${clean && !clean.endsWith('\n')?'\n':''}<!-- VibeKit:start -->\n${rules}\n<!-- VibeKit:end -->`)
    if (mcp.error || mcp.status!==0) {
      const args=app==='claude'?['mcp','add','--scope','user','--transport','http','cloudflare',endpoint]:['mcp','add','cloudflare','--url',endpoint]
      if (mcp.error || run(app,args).status!==0) {
        extras=false
        console.warn(`${app}: MCP не подтверждён. Повторите START.cmd после установки CLI.`)
      }
      else save(flag,endpoint)
    } else if (!mcp.stdout.includes(endpoint)) console.warn(`${app}: сохранён имеющийся MCP cloudflare, проверьте адрес.`)
    const rtk=run('rtk',app==='codex'?['init','-g','--codex']:['init','-g','--auto-patch'])
    if (rtk.status!==0) {
      extras=false
      console.warn(`RTK для ${app}: не настроен. Проверьте rtk init --help.`)
    }
  } else {
    if (current!==clean) save(file,clean)
    if (existsSync(flag) && mcp.stdout?.includes(endpoint)) {
      const args=app==='claude'?['mcp','remove','--scope','user','cloudflare']:['mcp','remove','cloudflare']
      if (run(app,args).status===0) renameSync(flag,join(backup,app,'cloudflare'))
      else console.warn(`Проверьте ${app} mcp list`)
    }
  }
  console.log(`${app}: ${action} ${extras?'✓':'— навыки установлены, проверьте предупреждения'}`)
}
if(action!=='check') console.log('Резервная папка:',backup)
