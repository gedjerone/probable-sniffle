import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {cpSync,existsSync,mkdirSync,readdirSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve,join,basename} from 'node:path'

const [kind,folder]=process.argv.slice(2)
if (!folder || !['shop','saas','landing','admin','mini','bot'].includes(kind))
  throw Error('node new.mjs shop|saas|landing|admin|mini|bot <empty-folder>')
const cwd=resolve(folder)
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
mkdirSync(cwd,{recursive:true})
if (readdirSync(cwd).some(n=>n!=='.git')) throw Error('Нужна пустая папка проекта.')
let inside=false
try {inside=git('rev-parse','--is-inside-work-tree')==='true'} catch {}
if (inside && (!existsSync(join(cwd,'.git')) || git('status','--porcelain'))) throw Error('Выберите отдельную папку вне других проектов.')
if (!inside) git('init','-b','main')
for (const [k,v] of [['user.name','Local Builder'],['user.email','builder@localhost.invalid']]) {
  try {git('config','--get',k)} catch {git('config','--local',k,v)}
}
const skip=['node_modules','.next','__pycache__','.venv','.pytest_cache','next-env.d.ts','.env','test-results','playwright-report']
cpSync(join(import.meta.dirname,'assets'),cwd,{recursive:true,filter:f=>!skip.includes(basename(f)) && !f.endsWith('.tsbuildinfo')})
const hex=()=>randomBytes(24).toString('hex')
const env=readFileSync(join(cwd,'.env.example'),'utf8').replace('DB_ROOT=',`DB_ROOT=${hex()}`).replace('DB_APP=',`DB_APP=${hex()}`).replace('PROFILE=shop',`PROFILE=${kind}`)
writeFileSync(join(cwd,'.env'),env,{flag:'wx',mode:0o600})
const rules=`Профиль: ${kind}. Читай vibe-build и vibe-check. Фронт только TypeScript strict. Перед изменениями API обнови модели, после — node contract.mjs. Каждый фикс сохраняй отдельным локальным коммитом. Не публикуй демо как готовый продукт.\n`
for(const name of ['AGENTS.md','CLAUDE.md']) writeFileSync(join(cwd,name),rules)
git('check-ignore','.env')
git('add','--','.')
if (git('ls-files','.env')) throw Error('Секрет попал в индекс')
git('commit','-m',`chore: start ${kind} with typed API and local environment`)
console.log(cwd,git('rev-parse','--short','HEAD'))
