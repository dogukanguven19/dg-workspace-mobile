/* Generic local observation picker, no hotel data, no API, no ratings. */
(function(root){
'use strict';
const CLEAN=['Dust','Hair','Stains','Crumbs / debris','Fingerprints','Watermarks','Smudges','Residue','Limescale','Soap residue','Unpleasant odor','Clean'];
const CONDITION=['Scratches','Scuff marks','Chips','Cracks','Wear','Discoloration','Peeling finish','Loose fitting','Broken / damaged','Rust / corrosion','Tears / fraying','Malfunctioning','In good condition'];
const FABRIC_CLEAN=['Hair','Stains','Dust','Lint / debris','Unpleasant odor','Clean'];
const FABRIC_COND=['Discoloration','Wear','Tears / fraying','Holes','Pilling','Loose stitching','In good condition'];
const BOTH=[...CLEAN,...CONDITION];
const groups={};
function group(id,label,items,issues,area='',areas=null){groups[id]={id,label,items,issues,area:area||label,areas}}
group('collateral','Printed materials',['Service directory','In-room dining menu','Notepad','Stationery','Magazine','Printed information','Pen'],['Stains','Torn pages','Bent / creased pages','Wear','Discoloration','Damaged cover','In good condition'],'Guest room');
group('bedClean','Bed cleanliness',['Bed sheet','Pillowcase','Duvet cover','Mattress protector','Bedspread','Decorative cushion','Headboard'],FABRIC_CLEAN,'Bed');
group('bedCondition','Bed condition',['Bed sheet','Pillowcase','Duvet cover','Mattress protector','Bedspread','Decorative cushion','Mattress','Bed frame','Headboard'],[...FABRIC_COND,'Scratches','Scuff marks','Loose fitting','Broken / damaged'],'Bed');
group('bedBoth','Bed linens',['Bed sheet','Pillowcase','Duvet cover','Mattress protector','Bedspread','Decorative cushion'],[...FABRIC_CLEAN,...FABRIC_COND],'Bed');
const bedroomItems=['Bedside table','Desk','Coffee table','Floor','Carpet','Chair','Sofa','Headboard','Wardrobe','Drawer','Shelf','Luggage rack','Windowsill','Curtains','Window','Mirror','TV','Remote control','Telephone','Lamp','Light switch','Door / handle','Skirting board','Minibar cabinet','Safe','Air vent','Wall','Ceiling'];
group('bedroomClean','Bedroom cleanliness',bedroomItems,CLEAN,'Bedroom');
group('bedroomCondition','Bedroom condition',bedroomItems,CONDITION,'Bedroom');
group('balcony','Balcony / patio',['Floor','Table','Chair','Seat cushion','Railing','Door / handle','Window','Wall'],BOTH,'Balcony / patio');
const bathItems=['Vanity counter','Sink','Faucet','Toilet','Shower floor','Shower wall','Shower glass','Showerhead','Bathtub','Drain','Bathroom floor','Mirror','Shelf','Towel rail','Door / handle','Grout / sealant','Wall','Ceiling','Light fixture','Wastebasket'];
group('bathClean','Bathroom cleanliness',bathItems,CLEAN,'Bathroom');
group('bathCondition','Bathroom condition',bathItems,CONDITION,'Bathroom');
const linenItems=['Bath towel','Hand towel','Face towel','Bath mat','Bathrobe','Slippers'];
group('linenClean','Bathroom linen cleanliness',linenItems,FABRIC_CLEAN,'Bathroom linens');
group('linenCondition','Bathroom linen condition',linenItems,FABRIC_COND,'Bathroom linens');
group('bathFloor','Bathroom floor',['Floor tiles','Grout','Corner of floor','Floor near vanity','Floor near toilet','Shower floor','Floor near door'],CLEAN,'Bathroom floor');
group('bathFixtures','Bathroom fixtures',['Sink','Faucet','Toilet','Toilet seat','Showerhead','Shower controls','Bathtub','Drain'],CLEAN,'Bathroom fixtures');
group('bathAppointments','Bathroom appointments',['Mirror','Vanity counter','Shelf','Shower glass','Towel rail','Door / handle','Light fixture','Wall'],CLEAN,'Bathroom appointments');
group('bedroomFloor','Bedroom floor',['Carpet','Hard floor','Under bed','Under desk','Near doorway','Near bedside table','Corners','Skirting board'],CLEAN,'Bedroom floor');
group('furnitureClean','Furniture surfaces',bedroomItems.filter(x=>!['Floor','Carpet','Wall','Ceiling','Skirting board'].includes(x)),CLEAN,'Bedroom furniture');
group('waste','Wastebaskets / ashtrays',['Bedroom wastebasket','Bathroom wastebasket','Ashtray'],['Not emptied','Visible debris','Residue','Stains','Unpleasant odor','Emptied and clean'],'Wastebasket / ashtray');
group('serviceware','Glassware / serviceware',['Water glass','Wine glass','Cup','Saucer','Plate','Cutlery','Carafe','Mug'],['Watermarks','Residue','Stains','Fingerprints','Lipstick marks','Dust','Unpleasant odor','Clean'],'Guest room serviceware');
group('ice','Ice bucket',['Ice bucket','Lid','Ice tongs'],['Residual melted water','Residue','Stains','Not refreshed','Clean'],'Ice bucket');
group('equipment','Equipment condition',['Lamp','Light bulb','Light switch','Remote control','Telephone','TV','Electronic outlet','Air conditioning control','Hairdryer','Safe'],['Not functioning','Intermittent operation','Loose fitting','Broken / damaged','Functioning properly'],'Guest room equipment');
group('eveningBedroom','Bedroom tidying',['Floor','Carpet','Bedside table','Desk','Coffee table','Chair','Sofa','Bedroom wastebasket','Reading materials'],['Crumbs / debris','Dust','Hair','Stains','Not emptied','Not straightened','Clean','Neatly arranged'],'Bedroom after evening service');
group('eveningBathroom','Bathroom cleaning',['Vanity counter','Sink','Faucet','Shower floor','Shower glass','Showerhead','Bathtub','Drain'],CLEAN,'Bathroom after evening service');
const publicAreas=['Lobby','Reception area','Elevator','Guest corridor','Staircase','Public restroom','Entrance','Exterior / grounds','Lounge seating area','Other public area'];
const publicItems=['Floor','Carpet','Table','Chair','Sofa','Seat cushion','Door / handle','Elevator buttons','Elevator walls','Handrail','Window','Mirror','Wall','Ceiling','Light fixture','Air vent','Artwork / décor','Wastebasket','Sink','Faucet','Toilet','Signage','Plant container','Outdoor furniture'];
group('publicClean','Public area cleanliness',publicItems,CLEAN,'',publicAreas);
group('publicCondition','Public area condition',publicItems,CONDITION,'',publicAreas);
group('vehicle','Hotel vehicle',['Seat','Seat belt','Floor mat','Carpet','Window','Door / handle','Dashboard','Armrest','Exterior body'],BOTH,'Hotel vehicle');

const bySection={
 guest_room:{7:'collateral',9:'bedClean',10:'bedCondition',20:'bedroomClean',21:'bedroomCondition',22:'balcony',35:'linenCondition',36:'linenClean',41:'bathClean',42:'bathCondition'},
 housekeeping_daily:{2:'bathFloor',3:'bathFixtures',4:'bathAppointments',6:'linenClean',7:'linenCondition',13:'bedroomFloor',14:'furnitureClean',15:'bedBoth',18:'waste',20:'serviceware',23:'ice',33:'equipment'},
 housekeeping_evening:{10:'eveningBedroom',11:'eveningBathroom',16:'linenClean',17:'linenCondition'},
 public_areas:{29:'publicClean',30:'publicCondition',31:'vehicle'}
};
const general={
 guest_room:['bedroomClean','bedroomCondition','bathClean','bathCondition','bedClean','bedCondition','linenClean','linenCondition','balcony','collateral'],
 housekeeping_daily:['bathFloor','bathFixtures','bathAppointments','bedroomFloor','furnitureClean','bedBoth','linenClean','linenCondition','waste','serviceware','ice','equipment'],
 housekeeping_evening:['eveningBedroom','eveningBathroom','linenClean','linenCondition'],
 public_areas:['publicClean','publicCondition','vehicle']
};
function choices(section,standard){
 if(!bySection[section])return [];
 if(!standard||standard==='@section')return general[section].map(id=>groups[id]);
 const m=/^([a-z_]+):(\d+)$/.exec(standard);
 if(!m||m[1]!==section)return [];
 const g=bySection[section][Number(m[2])];return g?[groups[g]]:[];
}
function fieldText(x){return typeof x==='string'?x.trim().replace(/\s+/g,' '):''}
function compose(g,item,issue,area,detail){
 if(!g||!g.issues.includes(issue))throw Error('Choose an observation.');
 item=fieldText(item);area=fieldText(g.areas?area:(area||g.area));detail=fieldText(detail);
 if(!item||!area)throw Error('Choose the location and item first.');
 return area+' — '+item+': '+issue+(detail?' ('+detail+')':'')+'.'
}
function append(current,line){
 if(current.split(/\r?\n/).some(x=>x.trim()===line))return current;
 return current+(current&&!current.endsWith('\n')?'\n':'')+line
}
function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function option(text,value=text){const o=element('option',text);o.value=value;return o}
function label(text,control){const l=element('label',undefined,'quick-field');l.append(element('span',text),control);return l}
function select(items,placeholder='Select…',custom=''){const s=element('select');s.append(option(placeholder,''),...items.map(v=>option(v)));if(custom)s.append(option(custom,'@other'));return s}
function input(placeholder,max=180){const i=element('input');i.type='text';i.placeholder=placeholder;i.maxLength=max;i.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};return i}
function mount(host,opts){
 if(!host)return;
 const list=choices(opts.section,opts.standard);
 host.replaceChildren();host.hidden=!list.length;if(!list.length)return;
 const note=opts.note;if(!note)return;
 const details=element('details',undefined,'quick-observations');details.open=!!opts.open;
 details.append(element('summary','Quick observations'));
 const body=element('div',undefined,'quick-body');details.append(body);host.append(details);
 const instruction=element('div','Choose an item, then tap an observation to add it to your note.','quick-hint');
 body.append(instruction);
 const category=select(list.map(g=>g.label),'Choose category');
 category.value=list[0].label;
 if(list.length>1)body.append(label('Category',category));
 const fields=element('div',undefined,'quick-fields');body.append(fields);
 const status=element('div','','quick-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const undo=element('button','Undo last addition','quick-undo');undo.type='button';undo.hidden=true;
 let last=null;
 function active(){return !opts.canEdit||opts.canEdit()}
 undo.onclick=()=>{
  if(!active()||!last)return;
  if(note.value===last.after){note.value=last.before;status.textContent='Last quick observation removed.'}
  else status.textContent='The note has been edited. Remove the line manually if needed.';
  last=null;undo.hidden=true
 };
 function draw(){
  const g=list.find(x=>x.label===category.value)||list[0];
  fields.replaceChildren();status.textContent='';
  const area=g.areas?select(g.areas.filter(a=>a!=='Other public area'),'Choose area','Other area'):null;
  const customArea=input('Enter specific area');
  if(area){
   const customAreaLabel=label('Other area',customArea);customAreaLabel.hidden=true;
   area.onchange=()=>{customAreaLabel.hidden=area.value!=='@other'};
   fields.append(label('Area',area),customAreaLabel)
  }
  const item=select(g.items,'Choose item','Other item'),custom=input('Enter item');
  const customLabel=label('Other item',custom);customLabel.hidden=true;
  item.onchange=()=>{customLabel.hidden=item.value!=='@other';extra.value=''};
  const extra=input('e.g. near the shower drain',300);
  fields.append(label('Item / surface',item),customLabel,label('Specific detail (optional)',extra));
  const chips=element('div',undefined,'quick-chips');fields.append(chips);
  for(const issue of [...new Set(g.issues)]){
   const b=element('button',issue,'quick-chip');b.type='button';
   if(['Clean','In good condition','Functioning properly','Emptied and clean','Neatly arranged'].includes(issue))b.className+=' quick-positive';
   b.onclick=()=>{
    if(!active())return;
    try{
     const where=area?(area.value==='@other'?customArea.value:area.value):g.area;
     const what=item.value==='@other'?custom.value:item.value;
     if(area&&!fieldText(where)){area.focus();throw Error('Choose the area first.')}
     if(!fieldText(what)){item.focus();throw Error('Choose the item first.')}
     const line=compose(g,what,issue,where,extra.value);
     const before=note.value,after=append(before,line);
     if(after===before){status.textContent='This observation is already in the note.';return}
     if(after.length>10000)throw Error('Observation is too long. Save this note and start another.');
     note.value=after;last={before,after};undo.hidden=false;status.textContent='Added: '+line;
    }catch(e){status.textContent=e.message}
   };chips.append(b)
  }
 }
 category.onchange=draw;draw();body.append(status,undo)
}
root.DGQuickObservations={choices,compose,append,mount};
})(globalThis);
