export const MAX_PHOTOS=12, MIN_GIFTS=3, MAX_GIFTS=20, DEFAULT_GIFTS=10;
// 礼物内容：上级由程序化平安果与纸条，其余全部来自真实 3D 模型。
export const GIFT_KINDS=['apple','lulu','rayanDeer','rayanSanta','minitree','sock','teddy','santa','deer','note'];
export const GIFT_LABELS={apple:'平安果',lulu:'水豚噜噜',rayanDeer:'驯鹿 Rayan',rayanSanta:'圣诞 Rayan',minitree:'小圣诞树',sock:'圣诞袜',teddy:'泰迪熊',santa:'圣诞老人玩偶',deer:'麋鹿玩偶',note:'纸条'};
export const giftPalette = value=>value==='pine'?'pine':'rose';
export function normalizeGiftSettings(notes,kinds){
 const allowed=i=>/^\d+$/.test(i)&&String(Number(i))===i&&Number(i)<MAX_GIFTS;
 const entries=v=>v&&typeof v==='object'?Object.entries(v):[];
 const text=Object.fromEntries(entries(notes).filter(([i,n])=>allowed(i)&&typeof n==='string'&&n.trim()).map(([i,n])=>[i,n.trim().slice(0,60)]));
 const types=Object.fromEntries(entries(kinds).filter(([i,t])=>allowed(i)&&GIFT_KINDS.includes(t)&&(t!=='note'||text[i])));
 for(const i of Object.keys(text))if(!types[i])types[i]='note';
 return {notes:text,giftKinds:types};
}
export function defaultGift(i,seed){
 if(!seed)return 'apple';
 let n=(seed+Math.floor(i/4)*2371)>>>0;
 const pool=GIFT_KINDS.filter(kind=>kind!=='note');
 for(let j=pool.length-1;j>0;j--){n=(Math.imul(n,1664525)+1013904223)>>>0;const k=n%(j+1);[pool[k],pool[j]]=[pool[j],pool[k]]}
 const group=pool.slice(0,4);
 return group[i%group.length];
}
