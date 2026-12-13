import { expect, test } from '../vendor/calccanvas/node_modules/@playwright/test/index.mjs';

test('generates the schedule and both parametric typicals from the basic inputs', async ({page}) => {
  await page.goto('./t/fin-plate/');
  await page.getByRole('button', {name:'No Notch Schedule'}).click();
  await expect(page.getByLabel('Bolt size')).toHaveValue('20');
  await expect(page.getByLabel('Fin plate grade')).toHaveValue('275');
  await expect(page.getByLabel('Hole diameter')).toBeHidden();
  await expect(page.getByText('(6 selected)')).toBeVisible();
  await page.getByRole('button', {name:'Generate Schedule'}).click();
  await expect(page.locator('#matrix button')).toHaveCount(66);
  await page.locator('#matrix button').filter({hasText:/^D1$/}).first().click();
  await expect(page.locator('#inspection')).toContainText('ABCD web interaction');
  const single = page.getByRole('img', {name:'Single bolt column (S) elevation'});
  const double = page.getByRole('img', {name:'Double bolt column (D) elevation'});
  await expect(single).toContainText('hp');
  await expect(double).toContainText('p2');
  await expect(page.getByLabel('Symbolic dimensions')).toBeChecked();
  const file = page.waitForEvent('download');
  await page.locator('#excel').click();
  expect((await file).suggestedFilename()).toMatch(/xml$/);

  await page.getByLabel('UB762', {exact:true}).uncheck();
  await page.getByLabel('Number of thresholds').fill('2');
  await page.getByLabel('Custom thresholds').check();
  await page.getByLabel('Threshold 1 (kN)').fill('80');
  await page.getByLabel('Threshold 2 (kN)').fill('160');
  await expect(page.locator('#matrix')).toBeHidden();
  const shell = page.getByRole('navigation', {name:'Design workspace'});
  await shell.getByRole('button', {name:'Save',exact:true}).click();
  await expect(shell.getByText('Design saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Number of thresholds')).toHaveValue('2');
  await expect(page.getByLabel('Threshold 2 (kN)')).toHaveValue('160');
  await expect(page.getByText('(5 selected)')).toBeVisible();
  await page.getByRole('button', {name:'Generate Schedule'}).click();
  await expect(page.locator('#matrix button')).toHaveCount(10);
  await expect(page.locator('#matrix')).toContainText('≤160 kN');
  await expect(double.locator('title')).toHaveText(/Schematic geometry/);
  await page.getByLabel('Bolt size').selectOption('24');
  await page.getByRole('button', {name:'Generate Schedule'}).click();
  await expect(page.locator('#matrix')).toContainText('Outside scope');
});

test('notched beam pairs share project marks across saved designs and schedules', async ({page, context})=>{
  await page.goto('./t/fin-plate/');
  const project=await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('mcalc-platform',1);
      req.onupgradeneeded=()=>{for(const name of ['designs','projects'])req.result.createObjectStore(name,{keyPath:'id'});};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const id=crypto.randomUUID();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('projects','readwrite');
      tx.objectStore('projects').put({id,name:'Shared marks',settings:{},folders:[]});
      tx.oncomplete=resolve;tx.onerror=reject;
    });
    db.close();return id;
  });
  const url=new URL(page.url());
  url.searchParams.set('project',project);
  const other=await context.newPage();
  await Promise.all([page.goto(url.href),other.goto(url.href)]);
  for(const tab of [page,other]){
    await tab.getByRole('button',{name:'Beam-to-Beam with Notch'}).click();
    await tab.getByLabel('Supporting beam families',{exact:true}).selectOption('UB533');
    await tab.getByLabel('Supported beam families',{exact:true}).selectOption('UB406');
    await tab.getByLabel('Supported beam restraint').selectOption('restrained');
  }
  await other.getByText('Fin plate and bolt grid').click();
  await other.getByLabel('Plate free-edge distance').fill('55');
  await Promise.all([page,other].map(tab=>tab.getByRole('button',{name:'Generate Notch Schedule'}).click()));
  await expect(page.locator('#notch-matrix button')).toHaveText(/N1 \/ S[12]/);
  await expect(other.locator('#notch-matrix button')).toHaveText(/N1 \/ S[12]/);
  const first=await page.locator('#notch-matrix button').textContent();
  const second=await other.locator('#notch-matrix button').textContent();
  expect(first).not.toBe(second);
  await expect(page.locator('#notch-family-count')).toContainText('72 catalogue profile pairs checked');
  await page.locator('#notch-matrix button').click();
  await expect(page.getByRole('img',{name:'Selected beam pair section'})).toContainText('100 × 40 mm');
  await expect(page.getByRole('img',{name:'Typical parametric notch detail'})).toBeVisible();
  await expect(page.getByRole('img',{name:'Typical parametric fin plate detail'})).toBeVisible();
  const shell=page.getByRole('navigation',{name:'Design workspace'});
  await shell.getByRole('button',{name:'Save',exact:true}).click();
  await expect(shell.getByText('Design saved.')).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'Generate Notch Schedule'}).click();
  await expect(page.locator('#notch-matrix button')).toHaveText(first);
  await page.getByRole('button',{name:'No Notch Schedule'}).click();
  await page.getByLabel('Setback (mm)',{exact:true}).fill('10');
  await page.getByRole('button',{name:'Generate Schedule',exact:true}).click();
  await expect(page.locator('#matrix button').first()).toHaveText(first.split(' / ')[1]);
});

test('notch matrix puts supporting UB/UC families on rows and supported UB/UC families on columns',async({page})=>{
  await page.goto('./t/fin-plate/');
  await page.getByRole('button',{name:'Beam-to-Beam with Notch'}).click();
  const supporting=page.getByLabel('Supporting beam families',{exact:true});
  const supported=page.getByLabel('Supported beam families',{exact:true});
  for(const picker of [supporting,supported]){
    const families=await picker.locator('option').evaluateAll(options=>options.map(option=>option.value));
    expect(families.every(f=>/^(UB|UC)\d+$/.test(f))).toBe(true);
    expect(families.some(f=>f.startsWith('UC'))).toBe(true);
  }
  await supporting.selectOption(['UB533','UB610']);
  await supported.selectOption(['UB406','UB457','UB533']);
  await page.getByRole('button',{name:'Generate Notch Schedule'}).click();
  const matrix=page.locator('#notch-matrix');
  await expect(matrix.getByRole('columnheader')).toHaveText(['Supporting ↓ / Supported →','UB406','UB457','UB533']);
  await expect(matrix.getByRole('rowheader')).toHaveText(['UB533','UB610']);
  await matrix.locator('tbody tr').nth(1).getByRole('button').nth(1).click();
  await expect(page.locator('#notch-pair-label')).toHaveText('UB610 → UB457');
});

test('reopened notch designs keep unavailable families until the user replaces them',async({page})=>{
  await page.goto('./t/fin-plate/');
  await page.getByRole('button',{name:'Beam-to-Beam with Notch'}).click();
  const supporting=page.getByLabel('Supporting beam families',{exact:true});
  await supporting.selectOption('UB533');
  await page.getByLabel('Supported beam families',{exact:true}).selectOption('UB406');
  const shell=page.getByRole('navigation',{name:'Design workspace'});
  await shell.getByRole('button',{name:'Save',exact:true}).click();
  await expect(shell.getByText('Design saved.')).toBeVisible();
  await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('mcalc-platform');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    const designs=await new Promise(resolve=>{const r=db.transaction('designs').objectStore('designs').getAll();r.onsuccess=()=>resolve(r.result);});
    const legacy=node=>{
      if(!node||typeof node!=='object')return false;
      if(Array.isArray(node.notchCriteria?.supportFamilies)){node.notchCriteria.supportFamilies.push('IPE300');return true;}
      return Object.values(node).some(legacy);
    };
    const design=designs.find(legacy);
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('designs','readwrite');tx.objectStore('designs').put(design);
      tx.oncomplete=resolve;tx.onerror=reject;
    });
    db.close();
  });
  await page.reload();
  const error=page.locator('#notch-error');
  await expect(error).toHaveText('Notch schedules cover UB and UC families only. Replace unavailable families: IPE300.');
  await expect(supporting).toHaveValues(['UB533']);
  await page.getByRole('button',{name:'Generate Notch Schedule'}).click();
  await expect(error).toContainText('IPE300');
  await expect(page.locator('#notch-result')).toBeHidden();
  await page.getByLabel('Supported beam restraint').selectOption('restrained');
  await expect(error).toContainText('IPE300');
  await shell.getByRole('button',{name:'Save',exact:true}).click();
  await expect(shell.getByText('Design saved.')).toBeVisible();
  await page.reload();
  await expect(error).toContainText('IPE300');
  await supporting.selectOption(['UB533','UB610']);
  await expect(error).toBeEmpty();
  await page.getByRole('button',{name:'Generate Notch Schedule'}).click();
  await expect(page.locator('#notch-matrix').getByRole('rowheader')).toHaveText(['UB533','UB610']);
});
