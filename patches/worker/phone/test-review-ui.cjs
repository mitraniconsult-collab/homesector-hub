/* Node smoke test for task markup/interaction without real browser or network. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
let Phone;
const ctx={
  HTMLElement:class {},
  customElements:{get:()=>undefined,define:(name,cls)=>{Phone=cls}},
  confirm:()=>true,
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../../public/phone/ui.js'),'utf8'),ctx);
(async()=>{
  const view=new Phone(), id='a'.repeat(32);
  view.data={taskDrafts:{total:1,pending:1,items:[{id,order_ref:'TEST-5557',purpose:'shipping_update',status:'draft',created_at:1800000000,expires_at:1800086400}]}};
  let html=view.tasks();
  assert.match(html,/TEST-5557/);
  assert.match(html,/Отбележи прегледана/);
  assert.match(html,/Отхвърли/);
  assert.match(html,/не разрешава набиране/);
  assert.match(html,/1 за преглед \/ 1 общо/);
  let args;
  view.call=async(...values)=>{args=values};
  const b={dataset:{a:'task_review',decision:'reviewed',v:id},isConnected:true,disabled:false};
  await view.act(b);
  assert.deepEqual(args,['task_review','reviewed',id]);
  assert.equal(b.disabled,false);
  ctx.confirm=()=>false;
  args=undefined;
  await view.act(b);
  assert.equal(args,undefined);
  view.data.taskDrafts.items[0].status='reviewed';
  view.data.taskDrafts.items[0].reviewed_at=1800000010;
  html=view.tasks();
  assert.match(html,/Прегледана/);
  assert.match(html,/Без обаждане/);
  assert.doesNotMatch(html,/data-a="task_review"/);
  view.data.taskDrafts.items[0].order_ref='<script>bad</script>';
  assert.doesNotMatch(view.tasks(),/<script>/);
  console.log('Task UI markup, escaping, review workflow and cancel: OK');
})().catch(err=>{console.error(err);process.exitCode=1});
