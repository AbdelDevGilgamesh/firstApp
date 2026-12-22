// Older paid plans only saved a formatted portion. Recover its measured rows
// without regenerating the meal or changing any of its quantities.
const labels:Record<string,string>={
  'στήθος κοτόπουλου':'Chicken breast','κινόα':'Quinoa','αγγούρι':'Cucumber',
  'ντομάτα':'Tomato','ελαιόλαδο':'Olive oil','λεμόνι':'Lemon',
  'χυμός λεμονιού':'Lemon juice','σολομός':'Salmon','μπρόκολο':'Broccoli',
  'γλυκοπατάτα':'Sweet potato','γλυκοπατάτες':'Sweet potatoes','ρύζι':'Rice',
  'γιαούρτι':'Yogurt','αμύγδαλα':'Almonds','μούρα':'Berries','κοτόπουλο':'Chicken',
};
export function readPortion(portion:string) {
  const end=portion.search(/\.\s+/);
  if(end<0)return {portion,parts:[],method:portion};
  const parts=portion.slice(0,end).split(/,\s*(?=\d+(?:\.\d+)? g )/).map(value=>{
    const match=/^(\d+(?:\.\d+)?) g (.+)$/.exec(value);
    if(!match)return null;
    const name=match[2].trim();
    return {grams:Number(match[1]),name:labels[name.normalize('NFC').toLowerCase()]??name};
  });
  const rows=parts.filter(p=>p!==null);
  if(!rows.length||rows.length!==parts.length)return {portion,parts:[],method:portion};
  const method=portion.slice(end+1).trim();
  return {parts:rows,method,portion:rows.map(r=>r.grams+' g '+r.name).join(', ')+'. '+method};
}
