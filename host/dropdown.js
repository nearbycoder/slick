import {icon} from "./icons.js";

// A single menu for all Studio pickers. Mount at the root so scrolling
// inspectors cannot clip a menu. Listboxes hold a value, menus run actions.
export class Dropdown {
  static openMenu = null;
  static close() { Dropdown.openMenu?.close(); }
  constructor(trigger,{id=trigger.id+"-menu",label,choice=false,items,select,width=218}) {
    Object.assign(this,{trigger,choice,label,select,width});
    this.panel=document.createElement("div");
    this.panel.className="drop-menu";
    this.panel.id=id;
    this.panel.setAttribute("role",choice?"listbox":"menu");
    this.panel.setAttribute("aria-label",label);
    this.panel.hidden=true;
    if (typeof this.panel.showPopover==="function") this.panel.popover="manual";
    document.body.append(this.panel);
    trigger.setAttribute("aria-haspopup",choice?"listbox":"menu");
    trigger.setAttribute("aria-expanded","false");
    trigger.setAttribute("aria-controls",id);
    trigger.onclick=()=>this.panel.hidden?this.open():this.close();
    trigger.addEventListener("keydown",e=>{
      if(["ArrowDown","ArrowUp"].includes(e.key)){
        e.preventDefault();
        e.stopPropagation();
        this.open(e.key==="ArrowUp");
      }
    });
    this.panel.onkeydown=e=>this.navigate(e);
    this.setItems(items || []);
  }
  setItems(items,value=this.value) {
    this.items=items;
    this.panel.replaceChildren();
    this.options=[];
    let group;
    for (const item of items) {
      if(item.group && item.group!==group) {
        const section=document.createElement("div");
        section.className="drop-label";
        section.textContent=group=item.group;
        this.panel.append(section);
      }
      const button=document.createElement("button");
      button.type="button";
      button.tabIndex=-1;
      button.setAttribute("role",this.choice?"option":"menuitem");
      if (item.icon) button.innerHTML=icon(item.icon);
      const text=document.createElement("span");
      text.textContent=item.name;
      button.append(text);
      if(item.badge) {
        const badge=document.createElement("small");
        badge.textContent=item.badge;
        button.append(badge);
      }
      if (item.format) button.dataset.format=item.format;
      if (this.choice) button.insertAdjacentHTML("beforeend",icon("check"));
      button.disabled=!!item.disabled;
      button.dataset.value=item.value;
      button.onclick=()=>{
        if (this.choice) this.setValue(item.value);
        this.close(true);
        this.select(item.value);
      };
      this.options.push(button);
      this.panel.append(button);
    }
    if(this.choice) this.setValue(value ?? items[0]?.value);
  }
  setValue(value) {
    const item=this.items.find(item=>item.value===value);
    this.value=value;
    this.trigger.replaceChildren();
    if (item?.icon) this.trigger.innerHTML=icon(item.icon);
    const label=document.createElement("span");
    label.textContent=item?.name ?? this.label;
    this.trigger.append(label);
    this.trigger.insertAdjacentHTML("beforeend",icon("down"));
    this.trigger.setAttribute("aria-label",this.label+" · "+label.textContent);
    this.trigger.value=String(value??"");
    this.options.forEach((el,i)=>el.setAttribute("aria-selected",String(this.items[i].value===value)));
  }
  available(){ return this.options.filter(el=>!el.disabled && !el.hidden); }
  position() {
    const box=this.trigger.getBoundingClientRect(), gap=7, margin=10;
    const clip=this.trigger.closest(".panel")?.getBoundingClientRect();
    // On phones the keyboard and zoom can shrink or offset the visible area
    // while fixed positioning still uses the layout viewport.
    const v=window.visualViewport, style=getComputedStyle(this.panel);
    const inset=side=>parseFloat(style.getPropertyValue("--safe-"+side)) || 0;
    const top=Math.max(v?.offsetTop || 0,inset("top"));
    const left=Math.max(v?.offsetLeft || 0,inset("left"));
    const right=Math.min(v?v.offsetLeft+v.width:innerWidth,innerWidth-inset("right"));
    const bottom=Math.min(v?v.offsetTop+v.height:innerHeight,innerHeight-inset("bottom"));
    const down=bottom-box.bottom-margin-gap, up=box.top-top-margin-gap;
    if (!box.width || box.bottom<=Math.max(top,clip?.top??top) || box.top>=Math.min(bottom,clip?.bottom??bottom) ||
        box.right<=left || box.left>=right || Math.max(down,up)<36 || right-left<=2*margin) {
      this.close();
      return;
    }
    const width=Math.min(right-left-2*margin, Math.max(box.width,this.width));
    const below=down>=Math.min(this.panel.scrollHeight+2,375) || down>=up;
    Object.assign(this.panel.style,{
      width:width+"px",
      left:Math.max(left+margin,Math.min(right-margin-width,box.right-width))+"px",
      top:below ? (box.bottom+gap)+"px" : "auto",
      bottom:below ? "auto" : (innerHeight-box.top+gap)+"px",
      maxHeight:Math.min(375,Math.max(0,below?down:up))+"px"
    });
  }
  open(reverse=false) {
    Dropdown.close();
    const available=this.available();
    if(!available.length) return;
    Dropdown.openMenu=this;
    this.panel.hidden=false;
    this.panel.showPopover?.();
    this.trigger.setAttribute("aria-expanded","true");
    this.position();
    if(this.panel.hidden)return;
    const selected=available.find(el=>el.getAttribute("aria-selected")==="true");
    this.focus(selected||available[reverse?available.length-1:0]);
    this.search="";
  }
  close(returnFocus=false) {
    if(this.panel.hidden) return;
    this.panel.hidePopover?.();
    this.panel.hidden=true;
    this.trigger.setAttribute("aria-expanded","false");
    Dropdown.openMenu=null;
    if(returnFocus) this.trigger.focus({preventScroll:true});
  }
  focus(el) {
    el.focus({preventScroll:true});
    const r=el.getBoundingClientRect(), p=this.panel.getBoundingClientRect();
    if (r.bottom > p.bottom-5) this.panel.scrollTop += r.bottom-p.bottom+5;
    if (r.top < p.top+5) this.panel.scrollTop -= p.top-r.top+5;
  }
  navigate(e) {
    e.stopPropagation();
    const list=this.available(), i=list.indexOf(e.target);
    if (e.key==="Tab"){this.close(true);return;}
    if (e.key==="Enter"||e.key===" ") return;
    e.preventDefault();
    if (e.key==="Escape") return this.close(true);
    if (e.key==="Home") return this.focus(list[0]);
    if (e.key==="End") return this.focus(list.at(-1));
    if (e.key==="ArrowDown"||e.key==="ArrowUp") {
      this.focus(list[(i+list.length+(e.key==="ArrowDown"?1:-1))%list.length]);
    } else if (e.key.length===1) {
      this.search=(this.search || "")+e.key.toLowerCase();
      const hit=list.find(el=>el.querySelector("span").textContent.toLowerCase().startsWith(this.search));
      if(hit)this.focus(hit);
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>this.search="",600);
    }
  }
}
document.addEventListener("pointerdown",e=>{
  const menu=Dropdown.openMenu;
  if(menu&&!menu.trigger.contains(e.target)&&!menu.panel.contains(e.target)) menu.close();
},true);
const positionMenu=()=>Dropdown.openMenu?.position();
window.addEventListener("resize",positionMenu);
window.visualViewport?.addEventListener("resize",positionMenu);
window.visualViewport?.addEventListener("scroll",positionMenu);
window.addEventListener("scroll",e=>{
  const box=Dropdown.openMenu;
  if (box && !box.panel.contains(e.target)) box.position();
},true);
