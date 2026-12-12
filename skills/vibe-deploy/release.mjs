import {execFileSync} from "node:child_process"

const [action,target,project,domain,approval] = process.argv.slice(2)
const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim()
const sha=git("rev-parse","HEAD")
if (git("rev-parse","--show-prefix") || git("status","--porcelain"))
  throw Error("Запускайте из чистого корня Git.")
const approved=approval===`--apply=${sha}`
if(approval && !approved) throw Error("Не совпадает SHA. Проверьте релиз повторно.")
if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain??""))
  throw Error("Укажите домен без https:// и пути.")
if(action==="coolify"){
  if(target!=="local" || !/^[a-zA-Z0-9_-]{6,80}$/.test(project)) throw Error("Нужны local и UUID ресурса.")
  console.log({action,project,domain,sha})
  if(!approved) process.exit(0)
  const token=process.env.COOLIFY_TOKEN
  if(!token) throw Error("Нет COOLIFY_TOKEN в окружении.")
  async function api(path,body) {
    const r=await fetch("http://127.0.0.1:8000/api/v1/"+path,{
      method:body?"POST":"GET",redirect:"error",signal:AbortSignal.timeout(15000),
      headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
      body:body?JSON.stringify(body):undefined
    })
    if(!r.ok) throw Error(`Coolify: HTTP ${r.status}`)
    return r.json()
  }
  const result=await api("deploy",{uuid:project})
  const id=result.deployments?.[0]?.deployment_uuid
  if(!id) throw Error("Нет deployment_uuid. Проверьте очередь в панели.")
  console.log("Deployment:",id)
  for(let i=0;i<180;i++){
    const deployment=await api(`deployments/${encodeURIComponent(id)}`)
    if(deployment.status==="finished"){
      if(deployment.commit!==sha) throw Error("Проверьте фактический SHA в панели.")
      break
    }
    if(["failed","cancelled","canceled"].includes(deployment.status)||i===179)
      throw Error("Проверьте статус в Deployments, не повторяйте автоматически.")
    await new Promise(resolve=>setTimeout(resolve,5000))
  }
} else if(action==="vps") {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(target??"") ||
      !/^[a-z][a-z0-9-]{1,39}$/.test(project??"")) throw Error("Нужны SSH alias и имя проекта.")
  const paths=git("ls-tree","-r","--name-only",sha).split("\n")
  if(paths.some(p=>/(^|\/)(\.env($|\.(?!example$))|id_rsa|id_ed25519)|\.(key|pem|dump|bak)$/i.test(p)))
    throw Error("В Git найдены файлы, похожие на секреты.")
  if(!["compose.yaml","compose.vps.yaml","Caddyfile"].every(p=>paths.includes(p)))
    throw Error("Это не корень приложения VibeKit.")
  console.log({action,target,project,domain,sha,files:paths.length})
  if (!approved) process.exit(0)
  const archive=execFileSync("git",["archive","--format=tar",sha],{maxBuffer:128*1024*1024})
  const script=`
    set -eu
    umask 077
    base="$HOME/vibekit/${project}"
    mkdir -p "$base/releases"
    exec 9>"$base/lock"
    flock -n 9
    if [ ! -e "$base/.env" ]; then
      printf "DB_ROOT=%s\\nDB_APP=%s\\n" "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > "$base/.env.tmp"
      mv "$base/.env.tmp" "$base/.env"
    fi
    release=$(mktemp -d "$base/releases/${sha}.XXXXXX")
    tar -xf - -C "$release"
    cd "$release"
    export PUBLIC_DOMAIN=${domain}
    compose() { docker compose --env-file "$base/.env" -p ${project} -f compose.yaml -f compose.vps.yaml "$@"; }
    compose config -q
    compose build
    compose up -d --wait --wait-timeout 180
    ln -sfn "$release" "$base/current"
  `
  execFileSync("ssh",["-o","StrictHostKeyChecking=yes","-o","BatchMode=yes",target,script],
               {input:archive,stdio:["pipe","inherit","inherit"]})
} else throw Error("vps SSH_ALIAS PROJECT DOMAIN | coolify local RESOURCE_UUID DOMAIN")
const r=await fetch(`https://${domain}/api/health`,{redirect:"error",signal:AbortSignal.timeout(12000)})
if(!r.ok || (await r.json()).status!=="ok") throw Error("Не пройдена внешняя проверка.")
console.log(`HTTPS OK: https://${domain}`)
