import {compile} from '@vue/compiler-dom'
import {readFileSync, writeFileSync} from 'node:fs'

const read = path => readFileSync(path, 'utf8')
let source = ''
for (const name of ['admin']) {
  const {code} = compile(read('dev/templates/' + name + '.html'), {
    mode: 'function',
    prefixIdentifiers: true,
    hoistStatic: true
  })
  source += 'const ' + name + 'View = (()=>{\n' + code + '\n})()\n'
}
source += read('dev/app.js')
writeFileSync('static/app.js', source)
