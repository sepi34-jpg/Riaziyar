(()=> {
  const root=document.getElementById('ry-ai-tutor');
  if(!root)return;
  const $=id=>document.getElementById(id);
  const messagesEl=$('ry-ai-messages'),input=$('ry-ai-input'),send=$('ry-ai-send');
  const fileInput=$('ry-ai-file'),fileName=$('ry-ai-file-name'),status=$('ry-ai-status');
  const attach=$('ry-ai-attach'),reset=$('ry-ai-reset');
  let history=[],imageData=null,imageObjectUrl=null,busy=false;
  const setStatus=t=>{status.textContent=t||'';};
  const scrollBottom=()=>{messagesEl.scrollTop=messagesEl.scrollHeight;};
  function bubble(role,text,image){
    const el=document.createElement('div');el.className='ry-ai-message '+role;
    const label=document.createElement('small');label.textContent=role==='user'?'شما':'معلم هوشمند';el.appendChild(label);
    const body=document.createElement('div');body.textContent=text;el.appendChild(body);
    if(image){const img=document.createElement('img');img.src=image;img.alt='تصویر سؤال ارسال‌شده';el.appendChild(img);}
    messagesEl.appendChild(el);scrollBottom();
  }
  function showEmpty(){
    messagesEl.innerHTML='<div class="ry-ai-empty"><b>سلام! من معلم هوشمند ریاضی‌یارم.</b>سؤال ریاضی‌ات را بنویس یا از آن عکس بفرست. با هم قدم‌به‌قدم حلش می‌کنیم.</div>';
  }
  function clearImage(){
    imageData=null;fileInput.value='';fileName.textContent='';
    if(imageObjectUrl){URL.revokeObjectURL(imageObjectUrl);imageObjectUrl=null;}
  }
  function setBusy(v){
    busy=v;send.disabled=v;attach.disabled=v;reset.disabled=v;
    send.textContent=v?'در حال فکر کردن…':'ارسال سؤال';
  }
  async function sendMessage(){
    const message=input.value.trim();
    if(!message||busy)return;
    const client=window.riaziYarSupabase;
    if(!client){setStatus('اتصال حساب در دسترس نیست. صفحه را تازه‌سازی کن.');return;}
    setBusy(true);setStatus('');
    let session;
    try{
      const result=await client.auth.getSession();session=result.data?.session;
      if(!session){setStatus('برای استفاده از معلم هوشمند، ابتدا وارد حساب ریاضی‌یار شو.');setBusy(false);return;}
      const currentImage=imageData;
      bubble('user',message,currentImage);
      input.value='';
      const pending=document.createElement('div');pending.className='ry-ai-pending';pending.textContent='معلم هوشمند در حال بررسی سؤال است…';messagesEl.appendChild(pending);scrollBottom();
      const response=await fetch('/api/ai-tutor',{
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
        body:JSON.stringify({message,history:history.slice(-8),image:currentImage})
      });
      const data=await response.json().catch(()=>({}));
      pending.remove();
      if(!response.ok)throw new Error(data.error||'پاسخ دریافت نشد. کمی بعد دوباره امتحان کن.');
      const answer=String(data.answer||'پاسخ خالی دریافت شد.');
      history.push({role:'user',content:message},{role:'assistant',content:answer});
      history=history.slice(-8);
      bubble('assistant',answer);
      clearImage();
    }catch(error){
      const pending=messagesEl.querySelector('.ry-ai-pending');pending?.remove();
      setStatus(error.message||'ارتباط با معلم هوشمند برقرار نشد.');
    }finally{setBusy(false);input.focus();}
  }
  send.addEventListener('click',sendMessage);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();}});
  attach.addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',()=>{
    const file=fileInput.files?.[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setStatus('فقط تصویر JPG، PNG یا WebP قابل ارسال است.');clearImage();return;}
    if(file.size>3*1024*1024){setStatus('حجم تصویر باید کمتر از ۳ مگابایت باشد.');clearImage();return;}
    const reader=new FileReader();
    reader.onload=()=>{imageData=String(reader.result);imageObjectUrl=URL.createObjectURL(file);fileName.textContent=file.name;setStatus('تصویر آمادهٔ ارسال است.');};
    reader.onerror=()=>setStatus('خواندن تصویر ناموفق بود.');
    reader.readAsDataURL(file);
  });
  reset.addEventListener('click',()=>{history=[];clearImage();showEmpty();setStatus('گفت‌وگو پاک شد.');});
  root.querySelectorAll('[data-ai-example]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.aiExample||'';input.focus();}));
  showEmpty();
})();