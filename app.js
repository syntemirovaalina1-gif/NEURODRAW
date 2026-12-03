const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');
const words = ['Человек','Дом','Солнце','Дерево','Рыба','Машина','Облако','Цветок','Чашка','Звезда'];
let round = 0, score = 0, correct = 0, attempts = 0, seconds = 20, timerId = null;
let drawing = false, erasing = false, hasInk = false, strokes = [], currentStroke = [];
let roundDone = false;
const $ = id => document.getElementById(id);

function setupCanvas(){
  ctx.fillStyle='#f7f8fc'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.lineCap='round'; ctx.lineJoin='round';
}
setupCanvas();
function point(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};
}
canvas.addEventListener('pointerdown',e=>{
  if(roundDone)return;
  drawing=true; canvas.setPointerCapture(e.pointerId);
  const p=point(e); currentStroke=[p]; drawDot(p);
  $('canvasHint').classList.add('hide'); hasInk=true;
});
canvas.addEventListener('pointermove',e=>{
  if(!drawing)return;
  const p=point(e); currentStroke.push(p);
  const prev=currentStroke[currentStroke.length-2];
  ctx.strokeStyle=erasing?'#f7f8fc':'#222a3a';
  ctx.lineWidth=erasing?34:Number($('brushSize').value);
  ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.stroke();
});
function drawDot(p){
  ctx.fillStyle=erasing?'#f7f8fc':'#222a3a';ctx.beginPath();ctx.arc(p.x,p.y,(erasing?17:Number($('brushSize').value)/2),0,Math.PI*2);ctx.fill();
}
canvas.addEventListener('pointerup',()=>{if(drawing){drawing=false;if(currentStroke.length)strokes.push(currentStroke);currentStroke=[];}});
canvas.addEventListener('pointercancel',()=>{drawing=false;});
function redraw(){
  setupCanvas();
  strokes.forEach(s=>{if(!s.length)return;ctx.strokeStyle='#222a3a';ctx.lineWidth=Number($('brushSize').value);ctx.beginPath();ctx.moveTo(s[0].x,s[0].y);s.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.stroke();if(s.length===1){ctx.fillStyle='#222a3a';ctx.beginPath();ctx.arc(s[0].x,s[0].y,4,0,Math.PI*2);ctx.fill();}});
  hasInk=strokes.length>0;$('canvasHint').classList.toggle('hide',hasInk);
}
function clearCanvas(){strokes=[];currentStroke=[];hasInk=false;setupCanvas();$('canvasHint').classList.remove('hide');}
$('penBtn').onclick=()=>{erasing=false;$('penBtn').classList.add('active');$('eraserBtn').classList.remove('active');};
$('eraserBtn').onclick=()=>{erasing=true;$('eraserBtn').classList.add('active');$('penBtn').classList.remove('active');};
$('clearBtn').onclick=clearCanvas;
$('undoBtn').onclick=()=>{strokes.pop();redraw();};

function startTimer(){
  clearInterval(timerId);seconds=20;updateTimer();
  timerId=setInterval(()=>{seconds--;updateTimer();if(seconds<=0){clearInterval(timerId);if(!roundDone)finishRound(true);}},1000);
}
function updateTimer(){
  $('timer').textContent=`00:${String(seconds).padStart(2,'0')}`;
  $('timerBar').style.width=(seconds/20*100)+'%';
}
function newRound(){
  if(round>=5){showFinal();return;}
  roundDone=false;clearCanvas();$('roundLabel').textContent=`РАУНД ${round+1} / 5`;
  $('taskWord').textContent=words[(round + Math.floor(Math.random()*words.length))%words.length];
  $('aiStatus').textContent='Готов анализировать твой рисунок';
  $('aiResult').innerHTML='<span class="result-spark">✧</span><span>Жду рисунок...</span>';
  $('guessBtn').disabled=false;$('guessBtn').style.opacity='1';
  startTimer();
}
function startGame(){round=0;score=0;correct=0;attempts=0;updateStats();$('game').scrollIntoView({behavior:'smooth'});newRound();}
$('startBtn').onclick=startGame;
function getFeatures(){
  const pts=strokes.flat();if(!pts.length)return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  pts.forEach(p=>{minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);});
  const w=maxX-minX,h=maxY-minY;
  const centerX=(minX+maxX)/2,centerY=(minY+maxY)/2;
  const strokeLengths=strokes.map(s=>s.length);
  const total=strokeLengths.reduce((a,b)=>a+b,0);
  const endpoints=strokes.length*2;
  return {w,h,ratio:w/Math.max(h,1),centerX,centerY,strokeCount:strokes.length,pointCount:total,endpoints,area:w*h,pts};
}
// Lightweight shape-based classroom recognizer. It uses drawing geometry, not a trained neural network.
function recognize(){
  const f=getFeatures();if(!f||f.pointCount<3)return {guess:'Пока не вижу рисунок',confidence:0};
  const {ratio,strokeCount,pointCount,w,h}=f;
  const candidates=[];
  const add=(name,confidence)=>candidates.push({guess:name,confidence:Math.max(0.12,Math.min(.94,confidence))});
  if(ratio>.55&&ratio<1.55&&strokeCount>=3)add('Человек',.42+Math.min(.35,strokeCount*.045));
  if(ratio>.75&&ratio<1.55&&strokeCount>=2)add('Дом',.40+Math.min(.3,strokeCount*.04));
  if(ratio>.85&&strokeCount<=3)add('Солнце',.38+Math.min(.35,pointCount/100));
  if(ratio<.9&&strokeCount>=3)add('Дерево',.38+Math.min(.34,strokeCount*.04));
  if(ratio>1.35&&strokeCount>=2)add('Рыба',.38+Math.min(.3,strokeCount*.04));
  if(ratio>1.4&&strokeCount>=2)add('Машина',.36+Math.min(.3,strokeCount*.04));
  if(ratio>1.2&&strokeCount<=2)add('Облако',.37+Math.min(.28,pointCount/120));
  if(strokeCount>=5)add('Цветок',.4+Math.min(.3,strokeCount*.035));
  if(ratio>.65&&ratio<1.4&&strokeCount<=2)add('Чашка',.35+Math.min(.25,pointCount/100));
  if(strokeCount===1&&ratio>.7&&ratio<1.3)add('Звезда',.34);
  candidates.sort((a,b)=>b.confidence-a.confidence);
  if(!candidates.length)return {guess:'Неизвестный рисунок',confidence:.25};
  return candidates[0];
}
function finishRound(timeout=false){
  if(roundDone)return;roundDone=true;clearInterval(timerId);attempts++;
  $('guessBtn').disabled=true;$('guessBtn').style.opacity='.5';
  $('aiStatus').textContent='Анализ завершён';
  const result=recognize();
  const target=$('taskWord').textContent;
  $('aiResult').innerHTML=`<span class="result-spark">✦</span><span>Моя версия: <b>${result.guess}</b> · ${Math.round(result.confidence*100)}%</span>`;
  const likely=result.guess===target;
  $('modalSymbol').textContent=likely?'✦':'🤔';
  $('modalTitle').textContent=likely?'Кажется, я угадал!':'ИИ пока не уверен';
  $('modalText').textContent=timeout?'Время вышло! ':''+`Я предположил: «${result.guess}». Твоё задание было: «${target}». Это учебное распознавание по форме рисунка — оно может ошибаться.`;
  $('correctBtn').style.display='block';
  $('resultModal').classList.remove('hidden');
}
$('guessBtn').onclick=()=>{if(!hasInk){$('aiStatus').textContent='Сначала нарисуй что-нибудь на холсте';return;}finishRound(false);};
$('skipBtn').onclick=()=>{if(roundDone)return;roundDone=true;clearInterval(timerId);attempts++;$('modalSymbol').textContent='↗';$('modalTitle').textContent='Задание пропущено';$('modalText').textContent=`Правильный ответ: «${$('taskWord').textContent}». Попробуй следующее!`;$('correctBtn').style.display='none';$('resultModal').classList.remove('hidden');};
$('closeModal').onclick=()=>{$('resultModal').classList.add('hidden');};
$('nextBtn').onclick=()=>{$('resultModal').classList.add('hidden');round++;newRound();};
$('correctBtn').onclick=()=>{correct++;score+=100;updateStats();$('modalTitle').textContent='Спасибо за обратную связь!';$('modalText').textContent='Твоя отметка поможет улучшить учебную демонстрацию распознавания.';$('correctBtn').style.display='none';};
function updateStats(){$('score').textContent=score;$('totalScore').textContent=score;$('correctCount').textContent=correct;$('attemptCount').textContent=attempts;}
function showFinal(){
  $('modalSymbol').textContent='🏆';$('modalTitle').textContent='Раунды завершены!';
  $('modalText').textContent=`Твой результат: ${score} очков. Угадано/подтверждено: ${correct}. Попыток: ${attempts}. Отличная работа!`;
  $('nextBtn').textContent='Играть ещё раз';$('nextBtn').onclick=()=>{$('resultModal').classList.add('hidden');$('nextBtn').textContent='Следующее задание →';startGame();};
  $('correctBtn').style.display='none';$('resultModal').classList.remove('hidden');
}
