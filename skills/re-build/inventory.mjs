import {existsSync, lstatSync, readFileSync, readdirSync, realpathSync, mkdirSync, writeFileSync} from "node:fs"
import {isAbsolute, join, relative, sep} from "node:path"

const root=realpathSync(".")
const dir=join(root,"rebuild")
const [action,source]=process.argv.slice(2)
const inside=(parent,child)=>{
  const rel=relative(parent,child)
  return rel!==".." && !rel.startsWith(".."+sep) && !isAbsolute(rel)
}
const manifest=join(dir,"parity.json")
if(action==="init" && source){
  const old=realpathSync(source)
  if(inside(old,root)||inside(root,old)) throw Error("Исходник и новая версия должны быть в отдельных папках.")
  if(existsSync(dir)) throw Error("rebuild уже существует, продолжайте по текущей карте.")
  const skip=new Set([".git",".next","node_modules",".venv","venv","vendor","__pycache__","coverage","dist","target","build","out","uploads","media","storage","backups","logs","secrets","keys"])
  const files=[]
  const stack=[old]
  while(stack.length){
    const folder=stack.pop()
    for (const entry of readdirSync(folder,{withFileTypes:true})){
      const name=entry.name, path=join(folder,name)
      if(entry.isSymbolicLink()||skip.has(name.toLowerCase())||/^\.env|credential|secret|password|token/i.test(name)) continue
      if(entry.isDirectory()) stack.push(path)
      else if(entry.isFile() && /(\.(tsx?|jsx?|mjs|cjs|py|rb|php|vue|svelte|go|rs|java|cs|kt|html|css|scss|prisma|graphql|proto|sh)|package\.json|pyproject\.toml|requirements.*\.txt|composer\.json|go\.mod|Cargo\.toml|Dockerfile|Caddyfile|compose\.ya?ml|openapi\.(json|ya?ml))$/i.test(name))
        files.push(relative(old,path).split(sep).join("/"))
    }
  }
  mkdirSync(dir)
  const write=(name,body)=>writeFileSync(join(dir,name),body,{flag:"wx"})
  write("files.json",JSON.stringify(files.sort(),null,2)+"\n")
  write("parity.json","[]\n")
  for (const [file,title,sections] of [
    ["PLAN","План перехода",["Исходная версия и ограничения","Карта функций по ролям","Приоритеты и новые модули","Этапы и открытые решения"]],
    ["UI","Карта экранов",["Навигация по ролям","Экраны, состояния и действия","Дефекты и целевой интерфейс","Сравнение до и после"]],
    ["BACKEND","Сервер",["API, события, очереди","Данные и инварианты","Дефекты и исправления","Совместимость и проверки"]],
    ["DATA","Миграция",["Соответствие полей","Репетиция и повтор","Сверка и расхождения","Защита резервных копий"]],
    ["RELEASE","Приёмка",["Функции по ID и результаты тестов","Ограничения и согласованные исключения","Порядок переключения","Условия и сценарий возврата"]]
  ]) write(file+".md",`# ${title}\n\n${sections.map(s=>"## "+s).join("\n\n")}\n`)
  console.log(`Индекс кандидатов: ${files.length}. Заполните карту по коду и проверкам (см. audit.md).`)
} else if(action==="check"){
  const rows=JSON.parse(readFileSync(manifest,"utf8"))
  if(!Array.isArray(rows)||!rows.length) throw Error("Нет карты функций.")
  const ids=new Set()
  let errors=0, waived=0
  for(const [index,row] of rows.entries()){
    const fail=reason=>{errors++;console.error(row?.id??index,reason)}
    if(!row||typeof row!=="object"){fail("нужен объект");continue}
    for(const key of ["id","feature","observation","target","acceptance","evidence"])
      if(typeof row[key]!=="string"||!row[key].trim()) fail(`нет ${key}`)
    if(ids.has(row.id)) fail("дубль ID")
    ids.add(row.id)
    if(!["P0","P1","P2"].includes(row.priority)) fail("приоритет")
    if(!["works","broken","partial","unknown"].includes(row.source)) fail("статус исходника")
    if(!["keep","fix","replace","retire"].includes(row.decision)) fail("решение")
    if(row.status==="waived"){
      waived++
      if(typeof row.approval!=="string"||!row.approval.trim()) fail("нет решения владельца")
    }else if(row.status!=="passed"||row.decision==="retire") fail("не пройдено или не согласовано исключение")
    if(typeof row.evidence==="string" && row.evidence){
      const file=join(root,row.evidence)
      if(isAbsolute(row.evidence)||!inside(root,file)||!existsSync(file)||!lstatSync(file).isFile()||!inside(root,realpathSync(file))||!lstatSync(file).size)
        fail("нужен непустой файл с результатом в новом проекте")
    }
  }
  console.log(`Пунктов: ${rows.length}, исключений: ${waived}, ошибок карты: ${errors}.`)
  if(errors)process.exitCode=1
}else throw Error("inventory.mjs init <source> | check")
