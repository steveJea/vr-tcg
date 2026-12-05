// 스토리 데이터(js/story-data*.js) 전체를 JSON 으로 stdout 에 덤프 (tools/story_sheet_apply.py 용)
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url), rd=p=>readFile(new URL(p,root),'utf8');
const html=await rd('index.html'), ctx=vm.createContext({window:{}});
for(const [,p] of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) vm.runInContext(await rd(p),ctx,{filename:p});
process.stdout.write(JSON.stringify(ctx.window.STORY_DATA.chapters));
