import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
const p=await browser.newPage()
await p.setContent(await readFile(resolve('../../docs/academic.html'),'utf8'))
await p.evaluate(()=>{const nav=document.querySelector('nav');document.querySelector('figure').after(nav)})
await p.pdf({format:'A4',path:'../../docs/academic.pdf',printBackground:true,margin:{top:'18mm',left:'18mm',bottom:'20mm',right:'18mm'},displayHeaderFooter:true,headerTemplate:'<div style="margin-left:18mm;font:600 9px sans-serif;letter-spacing:1.5px;color:#3454d1">OPERVIA TWIN &nbsp; / &nbsp; PROJECT REPORT</div>',footerTemplate:'<div style="width:100%;padding:0 18mm;display:flex;justify-content:space-between;color:#63738b;font:10px sans-serif"><span>Celestial Ivory Signature Edition</span><span><span class="pageNumber"></span> &nbsp;/&nbsp; <span class="totalPages"></span></span></div>'})
}finally{await browser.close()}
