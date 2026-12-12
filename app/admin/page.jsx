'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_CATEGORIES, DEFAULT_LANGUAGES, BINDINGS, TAGS, DEFAULT_OFFER_TYPES, MANDATORY_BOOK_FIELDS, getBookCategories, getCategoryArabic, CAT_AR } from '@/lib/constants';
import { formatCurrencyPrice } from '@/lib/currencies';
import PageBackground from '@/components/PageBackground';
import { renderDescription } from '@/components/FormattedDescription';

const EMPTY_BOOK = {
  title:'',author:'',translator:'',publisher:'',sku:'',language:'Arabic',category:'Aqeedah',categories:['Aqeedah'],
  description:'',volumes:'',binding:'Hardcover',pages:'',edition:'',dimensions:'',weight:'',
  mrp:'',price:'',offerType:'',stockCount:'',
  inStock:true,comingSoon:false,visible:true,tags:[],coverUrl:'',coverThumb:'',gallery:[],
};
const EMPTY_EBOOK = {
  title:'',author:'',translator:'',publisher:'',sku:'',language:'Arabic',category:'Aqeedah',categories:['Aqeedah'],
  description:'',binding:'Hardcover',pages:'',
  mrp:'',price:'',offerType:'',
  inStock:true,comingSoon:false,visible:true,tags:[],coverUrl:'',coverThumb:'',gallery:[],
};

// Labels shown next to the field + used to build the "please fill these in"
// validation message. Must match MANDATORY_BOOK_FIELDS keys in lib/constants.js.
const FIELD_LABELS = { title:'Title', author:'Author', category:'Category', language:'Language', price:'Sale Price', stockCount:'Stock Count', binding:'Binding' };
const EMPTY_BUNDLE = {
  name:'',description:'',slug:'',sku:'',bookSlugs:[],
  totalMrp:'',bundlePrice:'',offerType:'',stockCount:'',active:true,
};

const EMPTY_SLIDE = {
  mode:'book', bookSlug:'', imageUrl:'', eyebrow:'', title:'', subtitle:'',
  ctaLabel:'', ctaUrl:'', active:true,
};

const EMPTY_ACCESSORY = { name:'',description:'',price:'',mrp:'',stockCount:'',coverUrl:'',gallery:[],variants:[],visible:true };
const EMPTY_CLOTHING = { name:'',description:'',price:'',mrp:'',stockCount:'',coverUrl:'',gallery:[],variants:[],visible:true };
const EMPTY_COUPON = { code:'',type:'percent',value:'',minOrder:'',expiresAt:'',active:true };

const OFFER_COLORS = {
  'Sale':                {bg:'rgba(220,38,38,0.1)',  border:'rgba(220,38,38,0.3)',  text:'#dc2626'},
  'Limited Edition':     {bg:'rgba(124,58,237,0.1)', border:'rgba(124,58,237,0.3)', text:'#7c3aed'},
  'Limited Deal':        {bg:'rgba(184,150,90,0.1)', border:'rgba(184,150,90,0.3)', text:'#b8965a'},
  'Limited Time Offer':  {bg:'rgba(220,120,20,0.1)', border:'rgba(220,120,20,0.3)', text:'#dc7814'},
};

function OfferBadge({ type }) {
  if (!type) return null;
  const c = OFFER_COLORS[type] || OFFER_COLORS['Sale'];
  return <span style={{padding:'3px 10px',borderRadius:20,fontSize:9,fontWeight:500,letterSpacing:1,textTransform:'uppercase',background:c.bg,border:`1px solid ${c.border}`,color:c.text}}>{type}</span>;
}

function fmtPrice(n) { return n ? `₹${Number(n).toLocaleString('en-IN')}` : '—'; }
function fmt(iso)     { return new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }

const Label = ({children,hint}) => (
  <div style={{marginBottom:6}}>
    <div style={{fontSize:9,letterSpacing:'2px',textTransform:'uppercase',color:'#b8965a',fontWeight:500,display:'flex',alignItems:'center',gap:8}}>
      <span style={{width:12,height:1,background:'#b8965a',display:'inline-block'}}/>
      {children}
    </div>
    {hint && <div style={{fontSize:11,color:'#a09890',marginTop:2}}>{hint}</div>}
  </div>
);
const FInput = ({ value, onChange, placeholder, type='text', prefix, suffix, min }) => (
  <div style={{position:'relative',display:'flex',alignItems:'center'}}>
    {prefix && <span style={{position:'absolute',left:13,fontSize:13,color:'#a09890',pointerEvents:'none'}}>{prefix}</span>}
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      min={min}
      style={{
        width:'100%',
        padding:`11px 14px 11px ${prefix?'28px':'14px'}`,
        paddingRight:suffix?'40px':'14px',
        background:'#faf9f5',
        border:'1.5px solid rgba(27,67,50,0.12)',
        borderRadius:10,
        color:'#1a1712',
        fontSize:14,
        fontFamily:"'DM Sans',sans-serif",
        outline:'none',
        transition:'border-color .2s',
      }}
      onFocus={e => e.target.style.borderColor='#1b4332'}
      onBlur={e => e.target.style.borderColor='rgba(27,67,50,0.12)'}
    />
    {suffix && <span style={{position:'absolute',right:13,fontSize:12,color:'#a09890',pointerEvents:'none'}}>{suffix}</span>}
  </div>
);
const FSelect = ({ value, onChange, options, placeholder }) => (
  <select
    value={value}
    onChange={onChange}
    style={{
      width:'100%',
      padding:'11px 14px',
      background:'#faf9f5',
      border:'1.5px solid rgba(27,67,50,0.12)',
      borderRadius:10,
      color:value?'#1a1712':'#a09890',
      fontSize:14,
      fontFamily:"'DM Sans',sans-serif",
      outline:'none',
      cursor:'pointer',
      appearance:'none',
      transition:'border-color .2s',
    }}
    onFocus={e => e.target.style.borderColor='#1b4332'}
    onBlur={e => e.target.style.borderColor='rgba(27,67,50,0.12)'}
  >
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(o => (
      <option key={typeof o === 'string' ? o : o.val} value={typeof o === 'string' ? o : o.val}>
        {typeof o === 'string' ? o : o.label}
      </option>
    ))}
  </select>
);

// A select whose option list is admin-extensible: picking "+ Add new option…"
// swaps in a small text input; submitting it saves the new option to the
// shared taxonomy (via onAddOption) and selects it immediately.
const ADD_NEW = '__add_new__';
const TaxonomySelect = ({value,onChange,options,placeholder,onAddOption}) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft]   = useState('');

  if (adding) {
    return (
      <div style={{display:'flex',gap:6}}>
        <div style={{flex:1}}>
          <FInput value={draft} onChange={e=>setDraft(e.target.value)} placeholder="New option name" />
        </div>
        <button type="button" onClick={async ()=>{
            const v = draft.trim();
            if (!v) return;
            await onAddOption(v);
            onChange({ target: { value: v } });
            setAdding(false); setDraft('');
          }}
          style={{padding:'0 16px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>Add</button>
        <button type="button" onClick={()=>{setAdding(false);setDraft('');}}
          style={{padding:'0 14px',borderRadius:10,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:12,cursor:'pointer',flexShrink:0}}>✕</button>
      </div>
    );
  }

  return (
    <select value={value} onChange={e => e.target.value === ADD_NEW ? setAdding(true) : onChange(e)}
      style={{width:'100%',padding:'11px 14px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:10,color:value?'#1a1712':'#a09890',fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none',cursor:'pointer',appearance:'none',transition:'border-color .2s'}}
      onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o=><option key={o} value={o}>{o}</option>)}
      <option value={ADD_NEW}>+ Add new option…</option>
    </select>
  );
};

const TaxonomyMultiSelect = ({ selected = [], onChange, options = [], onAddOption }) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft]   = useState('');

  const toggle = (cat) => {
    if (selected.includes(cat)) {
      onChange(selected.filter(c => c !== cat));
    } else {
      onChange([...selected, cat]);
    }
  };

  return (
    <div>
      <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:8}}>
        {options.map(o => {
          const isSel = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              onClick={() => toggle(o)}
              style={{
                padding:'5px 12px',
                borderRadius:20,
                border:`1.5px solid ${isSel ? '#1b4332' : 'rgba(27,67,50,0.15)'}`,
                background: isSel ? '#1b4332' : '#faf9f5',
                color: isSel ? '#fff' : '#1a1712',
                fontSize:12,
                cursor:'pointer',
                fontFamily:"'DM Sans',sans-serif",
                transition:'all .15s'
              }}>
              {isSel ? `✓ ${o}` : o}
            </button>
          );
        })}
      </div>
      {adding ? (
        <div style={{display:'flex',gap:6}}>
          <div style={{flex:1}}>
            <FInput value={draft} onChange={e=>setDraft(e.target.value)} placeholder="New category name" />
          </div>
          <button type="button" onClick={async ()=>{
              const v = draft.trim();
              if (!v) return;
              await onAddOption(v);
              if (!selected.includes(v)) onChange([...selected, v]);
              setAdding(false); setDraft('');
            }}
            style={{padding:'0 16px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>Add</button>
          <button type="button" onClick={()=>{setAdding(false);setDraft('');}}
            style={{padding:'0 14px',borderRadius:10,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:12,cursor:'pointer',flexShrink:0}}>✕</button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          style={{background:'none',border:'none',color:'#2d6a4f',fontSize:12,cursor:'pointer',padding:0,textDecoration:'underline'}}>
          + Add new category
        </button>
      )}
    </div>
  );
};

const MultiTagInput = ({ value = '', onChange, placeholder = 'Add and press Enter…' }) => {
  const [draft, setDraft] = useState('');
  const tags = String(value || '').split(',').map(s => s.trim()).filter(Boolean);

  const addTag = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const parts = clean.split(',').map(s => s.trim()).filter(Boolean);
    const updated = [...tags];
    for (const p of parts) {
      if (!updated.includes(p)) updated.push(p);
    }
    onChange(updated.join(', '));
    setDraft('');
  };

  const removeTag = (indexToRemove) => {
    const updated = tags.filter((_, idx) => idx !== indexToRemove);
    onChange(updated.join(', '));
  };

  return (
    <div style={{
      background:'#faf9f5',
      border:'1.5px solid rgba(27,67,50,0.12)',
      borderRadius:10,
      padding:'6px 8px',
      minHeight:44,
      display:'flex',
      flexWrap:'wrap',
      gap:6,
      alignItems:'center',
      transition:'border-color .2s'
    }}
    onFocus={e=>e.currentTarget.style.borderColor='#1b4332'}
    onBlur={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.12)'}>
      {tags.map((tag, idx) => (
        <span key={idx} style={{
          display:'inline-flex',
          alignItems:'center',
          gap:5,
          padding:'4px 10px',
          background:'rgba(27,67,50,0.08)',
          color:'#1b4332',
          borderRadius:16,
          fontSize:12,
          fontWeight:500
        }}>
          {tag}
          <button
            type="button"
            onClick={() => removeTag(idx)}
            style={{
              background:'none',
              border:'none',
              color:'#1b4332',
              cursor:'pointer',
              padding:0,
              fontSize:13,
              lineHeight:1,
              display:'flex',
              alignItems:'center',
              opacity:0.6
            }}
            onMouseEnter={e=>e.currentTarget.style.opacity='1'}
            onMouseLeave={e=>e.currentTarget.style.opacity='0.6'}>
            ✕
          </button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addTag(draft);
          } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
            removeTag(tags.length - 1);
          }
        }}
        onBlur={() => {
          if (draft.trim()) addTag(draft);
        }}
        placeholder={tags.length === 0 ? placeholder : '+ add another'}
        style={{
          flex:1,
          minWidth:120,
          border:'none',
          background:'transparent',
          outline:'none',
          fontSize:13,
          color:'#1a1712',
          fontFamily:"'DM Sans',sans-serif",
          padding:'4px 6px'
        }}
      />
    </div>
  );
};

export default function AdminPage() {
  const [view, setView]           = useState('login');
  const [tab, setTab]             = useState('books');
  const [pw, setPw]               = useState('');
  const [pwErr, setPwErr]         = useState('');
  const [session, setSession]     = useState('');

  useEffect(() => {
    let stored;
    try { stored = localStorage.getItem('mn_admin_session'); } catch {}
    if (!stored) return;
    setSession(stored); setView('dashboard');
    loadBooks(stored); loadBundles(stored); loadOrders(stored); loadUsers(stored); loadViews(stored); loadTaxonomy(); loadSlides(stored); loadPicks(); loadAccessories(stored); loadClothing(stored); loadCoupons(stored); loadIgPosts(); loadHomeCats(); loadReviews(stored); loadEbooks(stored); loadSaleBar(); loadCurrencies(stored);
  }, []);

  const [books, setBooks]         = useState([]);
  const [bundles, setBundles]     = useState([]);
  const [orders, setOrders]       = useState([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [editingNoteRef, setEditingNoteRef] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [users, setUsers]         = useState([]);
  const [categoryDemand, setCategoryDemand] = useState([]);
  const [views, setViews]         = useState({});
  const [slides, setSlides]       = useState([]);
  const [picks, setPicks]         = useState({ featured: [], newArrivals: [] });
  const [homeCats, setHomeCats]   = useState(null); // null = not yet loaded; [] = admin cleared it
  const [homeCatsSaving, setHomeCatsSaving] = useState(false);
  const [homeCatDragIdx, setHomeCatDragIdx] = useState(null);
  const [newTopicCat, setNewTopicCat] = useState('');
  const [newTopicAr, setNewTopicAr] = useState('');
  const [igPosts, setIgPosts]     = useState([]);
  const [igPostInput, setIgPostInput] = useState('');
  const [igImageInput, setIgImageInput] = useState('');
  const [accessories, setAccessories] = useState([]);
  const [reorderList, setReorderList] = useState([]);
  const [dragIdx, setDragIdx] = useState(null);
  const [reorderSaving, setReorderSaving] = useState(false);
  const [reorderType, setReorderType] = useState('books'); // 'books' | 'bundles' | 'accessories' | 'clothing'
  const [positionInputs, setPositionInputs] = useState({});
  const [catDragIdx, setCatDragIdx] = useState(null);
  const [catReorderSaving, setCatReorderSaving] = useState(false);
  const [coupons, setCoupons]     = useState([]);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);
  const [saleBar, setSaleBar]     = useState({
    enabled: false,
    text1: 'On-going limited time sale',
    timerLabel: 'Sale countdown',
    endTime: '',
    text2: 'Any text admin can add here',
    link: '',
  });
  const [saleBarSaving, setSaleBarSaving] = useState(false);
  const [currencies, setCurrencies] = useState([]);
  const [currencyLastUpdated, setCurrencyLastUpdated] = useState(null);
  const [currencyRateDate, setCurrencyRateDate] = useState('');
  const [currencySyncing, setCurrencySyncing] = useState(false);
  const [currencyToggling, setCurrencyToggling] = useState({});
  const [currencySearch, setCurrencySearch] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('all'); // 'all' | 'visible' | 'hidden'
  const [reviews, setReviews]     = useState([]);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const pendingReviews = reviews.filter(r => r.status === 'pending');
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [editAccId, setEditAccId] = useState(null);
  const [accForm, setAccForm]     = useState(EMPTY_ACCESSORY);
  const [accImgMode, setAccImgMode] = useState('url');
  const [clothing, setClothing] = useState([]);
  const [editClothId, setEditClothId] = useState(null);
  const [clothForm, setClothForm] = useState(EMPTY_CLOTHING);
  const [clothImgMode, setClothImgMode] = useState('url');
  const [taxonomy, setTaxonomy]   = useState({ categories: DEFAULT_CATEGORIES, languages: DEFAULT_LANGUAGES, offerTypes: DEFAULT_OFFER_TYPES });
  const [loading, setLoading]     = useState(false);
  const [editSlug, setEditSlug]   = useState(null);
  const [slugInput, setSlugInput] = useState('');
  const [slugSaving, setSlugSaving] = useState(false);
  const [editAccSlug, setEditAccSlug] = useState(null);
  const [accSlugInput, setAccSlugInput] = useState('');
  const [accSlugSaving, setAccSlugSaving] = useState(false);
  const [editClothSlug, setEditClothSlug] = useState(null);
  const [clothSlugInput, setClothSlugInput] = useState('');
  const [clothSlugSaving, setClothSlugSaving] = useState(false);
  const [origNames, setOrigNames] = useState({author:'',translator:'',publisher:''});
  const [renameInputs, setRenameInputs] = useState({author:'',translator:'',publisher:''});
  const [renameSaving, setRenameSaving] = useState({author:false,translator:false,publisher:false});
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryInput, setCategoryInput] = useState('');
  const [categorySaving, setCategorySaving] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [editBundleId, setEditBundleId] = useState(null);
  const [editBundleSlug, setEditBundleSlug] = useState('');
  const [bundleSlugInput, setBundleSlugInput] = useState('');
  const [bundleSlugSaving, setBundleSlugSaving] = useState(false);
  const [editSlideId, setEditSlideId] = useState(null);
  const [form, setForm]           = useState(EMPTY_BOOK);
  const [bundleForm, setBundleForm] = useState(EMPTY_BUNDLE);
  const [bundleBookSearch, setBundleBookSearch] = useState('');
  const [bundleBookPage, setBundleBookPage] = useState(1);
  const [slideForm, setSlideForm] = useState(EMPTY_SLIDE);
  const [slideImgMode, setSlideImgMode] = useState('url');
  const [imgMode, setImgMode]     = useState('url');
  const [galleryInput, setGalleryInput] = useState('');
  const [search, setSearch]       = useState('');
  const [bookPage, setBookPage]   = useState(1);
  const [selected, setSelected]   = useState(new Set());
  const BOOK_PAGE_SIZE = 20;
  const [toast, setToast]         = useState({msg:'',type:'',show:false});
  const timer   = useRef(null);
  const fileRef = useRef(null);
  const galleryFileRef = useRef(null);
  const [galleryImgMode, setGalleryImgMode] = useState('upload');
  const accGalleryFileRef = useRef(null);
  const [accGalleryImgMode, setAccGalleryImgMode] = useState('upload');
  const [accGalleryInput, setAccGalleryInput] = useState('');
  const clothGalleryFileRef = useRef(null);
  const [clothGalleryImgMode, setClothGalleryImgMode] = useState('upload');
  const [clothGalleryInput, setClothGalleryInput] = useState('');

  // E-Books state
  const [ebooks, setEbooks] = useState([]);
  const [editEbookSlug, setEditEbookSlug] = useState(null);
  const [ebookForm, setEbookForm] = useState(EMPTY_EBOOK);
  const [ebookSlugInput, setEbookSlugInput] = useState('');
  const [ebookSlugSaving, setEbookSlugSaving] = useState(false);
  const [ebookImgMode, setEbookImgMode] = useState('url');
  const ebookFileRef = useRef(null);
  const ebookGalleryFileRef = useRef(null);
  const [ebookGalleryImgMode, setEbookGalleryImgMode] = useState('upload');
  const [ebookGalleryInput, setEbookGalleryInput] = useState('');
  const [ebookSearch, setEbookSearch] = useState('');
  const [ebookPage, setEbookPage] = useState(1);

  function f(k,v)  { setForm(p=>({...p,[k]:v})); }
  function bf(k,v) { setBundleForm(p=>({...p,[k]:v})); }
  function sf(k,v) { setSlideForm(p=>({...p,[k]:v})); }
  function af(k,v) { setAccForm(p=>({...p,[k]:v})); }
  function addVariant() { setAccForm(p=>({...p,variants:[...p.variants,{id:Date.now().toString(36),label:'',color:'#1b4332',stockCount:0}]})); }
  function updVariant(id,k,v) { setAccForm(p=>({...p,variants:p.variants.map(x=>x.id===id?{...x,[k]:v}:x)})); }
  function rmVariant(id) { setAccForm(p=>({...p,variants:p.variants.filter(x=>x.id!==id)})); }
  function addAccGalleryUrl(url) {
    if (!url?.trim()) return;
    af('gallery', [...(accForm.gallery||[]), url.trim()]);
  }
  function removeAccGalleryUrl(idx) {
    af('gallery', (accForm.gallery||[]).filter((_,i) => i !== idx));
  }
  function moveAccGalleryUrl(fromIdx, toIdx) {
    const list = [...(accForm.gallery || [])];
    if (toIdx < 0 || toIdx >= list.length) return;
    const [item] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, item);
    af('gallery', list);
  }
  async function handleAccGalleryFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';
    for (const file of files) {
      await new Promise(resolve => {
        readImgFile(file, (full) => {
          if (full) {
            setAccForm(p => ({ ...p, gallery: [...(p.gallery || []), full] }));
          }
          resolve();
        });
      });
    }
  }

  function clf(k,v) { setClothForm(p=>({...p,[k]:v})); }
  function addClothVariant() { setClothForm(p=>({...p,variants:[...p.variants,{id:Date.now().toString(36),label:'',size:'',color:'',stockCount:0}]})); }
  function updClothVariant(id,k,v) { setClothForm(p=>({...p,variants:p.variants.map(x=>x.id===id?{...x,[k]:v}:x)})); }
  function rmClothVariant(id) { setClothForm(p=>({...p,variants:p.variants.filter(x=>x.id!==id)})); }
  function addClothGalleryUrl(url) {
    if (!url?.trim()) return;
    clf('gallery', [...(clothForm.gallery||[]), url.trim()]);
  }
  function removeClothGalleryUrl(idx) {
    clf('gallery', (clothForm.gallery||[]).filter((_,i) => i !== idx));
  }
  function moveClothGalleryUrl(fromIdx, toIdx) {
    const list = [...(clothForm.gallery || [])];
    if (toIdx < 0 || toIdx >= list.length) return;
    const [item] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, item);
    clf('gallery', list);
  }
  async function handleClothGalleryFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';
    for (const file of files) {
      await new Promise(resolve => {
        readImgFile(file, (full) => {
          if (full) {
            setClothForm(p => ({ ...p, gallery: [...(p.gallery || []), full] }));
          }
          resolve();
        });
      });
    }
  }
  function cf(k,v) { setCouponForm(p=>({...p,[k]:v})); }
  async function loadCoupons(s=session) {
    try { const r=await fetch(`/api/coupons?password=${encodeURIComponent(s)}`); const d=await r.json(); setCoupons(d.coupons||[]); } catch {}
  }
  function getItemDetails(itemId, itemType) {
    if (!itemId) return { type: 'Item', icon: '📦', title: 'Unknown Item', url: '#' };
    const parts = itemId.split(':');
    const type = itemType || parts[0];
    const slugOrId = parts.slice(1).join(':') || itemId;

    if (type === 'book') {
      const b = books.find(x => x.slug === slugOrId);
      return {
        type: 'Book',
        icon: '📖',
        title: b?.title || slugOrId,
        url: `/book/${slugOrId}`,
      };
    }
    if (type === 'accessory') {
      const a = accessories.find(x => x.id === slugOrId || x.slug === slugOrId);
      return {
        type: 'Accessory',
        icon: '💎',
        title: a?.name || a?.title || slugOrId,
        url: `/accessory/${slugOrId}`,
      };
    }
    if (type === 'clothing') {
      const c = clothing.find(x => x.id === slugOrId || x.slug === slugOrId);
      return {
        type: 'Clothing',
        icon: '👕',
        title: c?.name || c?.title || slugOrId,
        url: `/clothing/${slugOrId}`,
      };
    }
    if (type === 'bundle' || type === 'combo') {
      const b = bundles.find(x => x.id === slugOrId || x.slug === slugOrId);
      return {
        type: 'Combo',
        icon: '📦',
        title: b?.name || slugOrId,
        url: `/combo/${b?.slug || slugOrId}`,
      };
    }
    return {
      type: (type || 'item').toUpperCase(),
      icon: '📦',
      title: slugOrId,
      url: '#',
    };
  }

  async function loadReviews(s=session) {
    setReviewsLoading(true);
    try {
      const r = await fetch(`/api/admin/reviews?password=${encodeURIComponent(s)}`);
      const d = await r.json();
      setReviews(d.reviews || []);
    } catch {}
    finally { setReviewsLoading(false); }
  }
  const loadPendingReviews = loadReviews;

  async function reviewAction(reviewId, itemId, action) {
    try {
      const r = await fetch('/api/admin/reviews', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, reviewId, itemId, action }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      showToast(action === 'approve' ? '✓ Review approved!' : action === 'reject' ? 'Review marked as rejected.' : 'Review updated.', 'success');
      await loadReviews();
    } catch(e) { showToast(e.message, 'error'); }
  }

  async function deleteReview(reviewId, itemId) {
    if (!window.confirm('Are you sure you want to permanently delete this review?')) return;
    try {
      const r = await fetch('/api/admin/reviews', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, reviewId, itemId }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to delete');
      showToast('🗑 Review deleted.', 'success');
      await loadReviews();
    } catch(e) { showToast(e.message, 'error'); }
  }
  async function saveCoupon() {
    if (!couponForm.code.trim()) { showToast('Coupon code is required.','error'); return; }
    if (!couponForm.value) { showToast('Discount value is required.','error'); return; }
    setLoading(true);
    try {
      const r = await fetch('/api/coupons',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...couponForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast('✓ Coupon created!','success');
      setCouponForm(EMPTY_COUPON); await loadCoupons();
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }
  async function delCoupon(code) {
    if (!confirm(`Delete coupon ${code}?`)) return;
    try { await fetch(`/api/coupons/${code}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})}); showToast('Deleted.'); await loadCoupons(); } catch { showToast('Failed.','error'); }
  }
  async function toggleCouponActive(code, active) {
    try { await fetch(`/api/coupons/${code}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,active})}); await loadCoupons(); showToast(active?'Activated.':'Deactivated.','success'); } catch { showToast('Failed.','error'); }
  }
  async function loadAccessories(s=session) {
    try { const r=await fetch(`/api/accessories?password=${encodeURIComponent(s)}`); const d=await r.json(); setAccessories(d.accessories||[]); } catch {}
  }
  async function saveAcc() {
    if (!accForm.name.trim()) { showToast('Name is required.','error'); return; }
    if (accForm.price==='') { showToast('Price is required.','error'); return; }
    if (accForm.stockCount==='') { showToast('Stock count is required.','error'); return; }
    setLoading(true);
    try {
      const r = editAccId
        ? await fetch(`/api/accessories/${editAccId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...accForm})})
        : await fetch('/api/accessories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...accForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editAccId?'✓ Accessory updated!':'✓ Accessory added!','success');
      await loadAccessories(); setView('dashboard'); setTab('accessories');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }
  async function delAcc(id) {
    if (!confirm('Delete this accessory?')) return;
    try { await fetch(`/api/accessories/${id}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})}); showToast('Deleted.'); await loadAccessories(); } catch { showToast('Failed.','error'); }
  }
  async function toggleAccVisible(id, visible) {
    try { await fetch(`/api/accessories/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,visible})}); await loadAccessories(); showToast(visible?'Shown on site.':'Hidden from site.','success'); } catch { showToast('Failed.','error'); }
  }
  function openEditAcc(a) {
    setEditAccId(a.id);
    setEditAccSlug(a.slug || a.id);
    setAccSlugInput(a.slug || a.id);
    setAccForm({ name:a.name||'',description:a.description||'',price:a.price??'',mrp:a.mrp??'',stockCount:a.stockCount??'',coverUrl:a.coverUrl||'',gallery:a.gallery||[],variants:a.variants||[],visible:a.visible!==false });
    setAccImgMode('url'); setAccGalleryImgMode('upload'); setAccGalleryInput(''); setView('accEditor');
  }
  async function renameAccSlug() {
    if (!accSlugInput.trim() || accSlugInput === editAccSlug) return;
    setAccSlugSaving(true);
    try {
      const r = await fetch(`/api/accessories/${editAccId}/rename`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,newSlug:accSlugInput})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ URL changed to /accessory/${d.newSlug}`,'success');
      setEditAccSlug(d.newSlug); setAccSlugInput(d.newSlug);
      await loadAccessories();
    } catch(e) { showToast(e.message,'error'); }
    finally { setAccSlugSaving(false); }
  }
  function handleAccImg(e) {
    const file=e.target.files?.[0];
    readImgFile(file, d=>af('coverUrl',d));
  }

  async function loadClothing(s=session) {
    try { const r=await fetch(`/api/clothing?password=${encodeURIComponent(s)}`); const d=await r.json(); setClothing(d.clothing||[]); } catch {}
  }
  async function saveCloth() {
    if (!clothForm.name.trim()) { showToast('Name is required.','error'); return; }
    if (clothForm.price==='') { showToast('Price is required.','error'); return; }
    if (clothForm.stockCount==='') { showToast('Stock count is required.','error'); return; }
    setLoading(true);
    try {
      const r = editClothId
        ? await fetch(`/api/clothing/${editClothId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...clothForm})})
        : await fetch('/api/clothing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...clothForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editClothId?'✓ Clothing item updated!':'✓ Clothing item added!','success');
      await loadClothing(); setView('dashboard'); setTab('clothing');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }
  async function delCloth(id) {
    if (!confirm('Delete this item?')) return;
    try { await fetch(`/api/clothing/${id}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})}); showToast('Deleted.'); await loadClothing(); } catch { showToast('Failed.','error'); }
  }
  async function toggleClothVisible(id, visible) {
    try { await fetch(`/api/clothing/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,visible})}); await loadClothing(); showToast(visible?'Shown on site.':'Hidden from site.','success'); } catch { showToast('Failed.','error'); }
  }
  function openEditCloth(a) {
    setEditClothId(a.id);
    setEditClothSlug(a.slug || a.id);
    setClothSlugInput(a.slug || a.id);
    setClothForm({ name:a.name||'',description:a.description||'',price:a.price??'',mrp:a.mrp??'',stockCount:a.stockCount??'',coverUrl:a.coverUrl||'',gallery:a.gallery||[],variants:a.variants||[],visible:a.visible!==false });
    setClothImgMode('url'); setClothGalleryImgMode('upload'); setClothGalleryInput(''); setView('clothEditor');
  }
  async function renameClothSlug() {
    if (!clothSlugInput.trim() || clothSlugInput === editClothSlug) return;
    setClothSlugSaving(true);
    try {
      const r = await fetch(`/api/clothing/${editClothId}/rename`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,newSlug:clothSlugInput})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ URL changed to /clothing/${d.newSlug}`,'success');
      setEditClothSlug(d.newSlug); setClothSlugInput(d.newSlug);
      await loadClothing();
    } catch(e) { showToast(e.message,'error'); }
    finally { setClothSlugSaving(false); }
  }
  function handleClothImg(e) {
    const file=e.target.files?.[0];
    readImgFile(file, d=>clf('coverUrl',d));
  }
  function clf(k,v) { setClothForm(p=>({...p,[k]:v})); }
  function addClothVariant() { setClothForm(p=>({...p,variants:[...p.variants,{id:Date.now().toString(36),label:'',size:'',color:'',stockCount:0}]})); }
  function updClothVariant(id,k,v) { setClothForm(p=>({...p,variants:p.variants.map(x=>x.id===id?{...x,[k]:v}:x)})); }
  function rmClothVariant(id) { setClothForm(p=>({...p,variants:p.variants.filter(x=>x.id!==id)})); }

  // ── E-BOOK FUNCTIONS ──
  const MANDATORY_EBOOK_FIELDS = ['title', 'category', 'language', 'price', 'binding'];
  async function loadEbooks(s=session) {
    try { const r=await fetch(`/api/ebooks?all=1&password=${encodeURIComponent(s)}`); const d=await r.json(); setEbooks(d.ebooks||[]); } catch {}
  }
  function ef(k,v) { setEbookForm(p=>({...p,[k]:v})); }
  function addEbookGalleryUrl(url) {
    if (!url?.trim()) return;
    ef('gallery', [...(ebookForm.gallery||[]), url.trim()]);
  }
  function removeEbookGalleryUrl(idx) {
    ef('gallery', (ebookForm.gallery||[]).filter((_,i) => i !== idx));
  }
  function moveEbookGalleryUrl(fromIdx, toIdx) {
    const list = [...(ebookForm.gallery || [])];
    if (toIdx < 0 || toIdx >= list.length) return;
    const [item] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, item);
    ef('gallery', list);
  }
  async function handleEbookGalleryFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';
    for (const file of files) {
      await new Promise(resolve => {
        readImgFile(file, (full) => {
          if (full) { setEbookForm(p => ({ ...p, gallery: [...(p.gallery || []), full] })); }
          resolve();
        });
      });
    }
  }
  function handleEbookImg(e) {
    const file=e.target.files?.[0];
    readImgFile(file, d=>ef('coverUrl',d));
  }
  function toggleEbookTag(t) { ef('tags', ebookForm.tags.includes(t)?ebookForm.tags.filter(x=>x!==t):[...ebookForm.tags,t]); }
  async function saveEbook() {
    const missing = MANDATORY_EBOOK_FIELDS.filter(k => {
      if (ebookForm.comingSoon && k==='price') return false;
      if (k==='category') return getBookCategories(ebookForm).length===0;
      return !String(ebookForm[k]??'').trim();
    }).map(k=>FIELD_LABELS[k]||k);
    if (missing.length) { showToast(`Please fill in: ${missing.join(', ')}.`,'error'); return; }
    setLoading(true);
    try {
      const r = editEbookSlug
        ? await fetch(`/api/ebooks/${editEbookSlug}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...ebookForm})})
        : await fetch('/api/ebooks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...ebookForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editEbookSlug?'✓ E-Book updated!':'✓ E-Book added!','success');
      await loadEbooks(); setView('dashboard'); setTab('ebooks');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }
  async function delEbook(slug) {
    if (!confirm('Delete this e-book?')) return;
    try { await fetch(`/api/ebooks/${slug}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})}); showToast('E-Book deleted.'); await loadEbooks(); } catch { showToast('Failed.','error'); }
  }
  async function toggleEbookVisible(slug, visible) {
    try { await fetch(`/api/ebooks/${slug}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,visible})}); await loadEbooks(); showToast(visible?'Shown on site.':'Hidden from site.','success'); } catch { showToast('Failed.','error'); }
  }
  async function openEditEbook(slug) {
    setLoading(true);
    try {
      const r=await fetch(`/api/ebooks/${slug}`); const d=await r.json();
      if (d.ebook) {
        setEditEbookSlug(slug);
        const cats = getBookCategories(d.ebook);
        setEbookForm({
          title:d.ebook.title||'',author:d.ebook.author||'',translator:d.ebook.translator||'',publisher:d.ebook.publisher||'',
          sku:d.ebook.sku||'',language:d.ebook.language||'Arabic',
          category:cats[0]||'Aqeedah',categories:cats.length?cats:['Aqeedah'],description:d.ebook.description||'',
          binding:d.ebook.binding||'Hardcover',pages:d.ebook.pages||'',
          mrp:d.ebook.mrp||'',price:d.ebook.price||'',offerType:d.ebook.offerType||'',
          inStock:d.ebook.inStock!==false,comingSoon:Boolean(d.ebook.comingSoon),visible:d.ebook.visible!==false,
          tags:d.ebook.tags||[],coverUrl:d.ebook.coverUrl||'',coverThumb:d.ebook.coverThumb||'',gallery:d.ebook.gallery||[],
        });
        setEbookImgMode('url'); setEbookGalleryImgMode('upload'); setEbookGalleryInput(''); setEbookSlugInput(slug); setView('ebookEditor');
      }
    } catch { showToast('Failed to load.','error'); }
    finally { setLoading(false); }
  }
  async function renameEbookSlug() {
    if (!ebookSlugInput.trim() || ebookSlugInput === editEbookSlug) return;
    setEbookSlugSaving(true);
    try {
      const r = await fetch(`/api/ebooks/${editEbookSlug}/rename`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,newSlug:ebookSlugInput})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ URL changed to /ebook/${d.newSlug}`,'success');
      setEditEbookSlug(d.newSlug); setEditEbookSlugInput(d.newSlug);
      await loadEbooks();
    } catch(e) { showToast(e.message,'error'); }
    finally { setEbookSlugSaving(false); }
  }
  function copyBookToEbook(book) {
    const cats = getBookCategories(book);
    setEbookForm({
      title:book.title||'',author:book.author||'',translator:book.translator||'',publisher:book.publisher||'',
      sku:book.sku||'',language:book.language||'Arabic',
      category:cats[0]||'Aqeedah',categories:cats.length?cats:['Aqeedah'],description:book.description||'',
      binding:book.binding||'Hardcover',pages:book.pages||'',
      mrp:book.mrp||'',price:book.price||'',offerType:book.offerType||'',
      inStock:true,comingSoon:Boolean(book.comingSoon),visible:book.visible!==false,
      tags:book.tags||[],coverUrl:book.coverUrl||'',coverThumb:book.coverThumb||'',gallery:book.gallery||[],
    });
    setEditEbookSlug(null);
    setEbookImgMode('url');
    setEbookGalleryImgMode('upload');
    setEbookGalleryInput('');
    setView('ebookEditor');
    showToast('Book data copied — review and save as E-Book.','success');
  }

  function showToast(msg,type='') {
    setToast({msg,type,show:true});
    clearTimeout(timer.current);
    timer.current = setTimeout(()=>setToast(t=>({...t,show:false})),3000);
  }

  async function login() {
    if (!pw.trim()) return;
    setLoading(true); setPwErr('');
    try {
      const r = await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Incorrect password.');
      setSession(pw); setView('dashboard'); setPw('');
      try { localStorage.setItem('mn_admin_session', pw); } catch {}
      loadBooks(pw); loadBundles(pw); loadOrders(pw); loadUsers(pw); loadViews(pw); loadTaxonomy(); loadSlides(pw); loadPicks(); loadAccessories(pw); loadClothing(pw); loadCoupons(pw); loadIgPosts(); loadHomeCats(); loadReviews(pw); loadEbooks(pw); loadSaleBar(); loadCurrencies(pw);
    } catch(e) { setPwErr(e.message); }
    finally { setLoading(false); }
  }

  async function loadBooks(s=session) {
    try { const r=await fetch(`/api/books?all=1&password=${encodeURIComponent(s)}`); const d=await r.json(); setBooks(d.books||[]); } catch {}
  }
  async function loadBundles(s=session) {
    try { const r=await fetch('/api/bundles'); const d=await r.json(); setBundles(d.bundles||[]); } catch {}
  }
  async function loadOrders(s=session) {
    try { const r=await fetch(`/api/orders?password=${encodeURIComponent(s)}`); const d=await r.json(); setOrders(d.orders||[]); } catch {}
  }
  async function loadUsers(s=session) {
    try {
      const r = await fetch(`/api/admin/users?password=${encodeURIComponent(s)}`);
      const d = await r.json();
      setUsers(d.users || []);
      setCategoryDemand(d.categoryDemand || []);
    } catch {}
  }
  async function loadViews(s=session) {
    try { const r=await fetch(`/api/analytics?password=${encodeURIComponent(s)}`); const d=await r.json(); setViews(d.views||{}); } catch {}
  }
  async function loadTaxonomy() {
    try { const r=await fetch(`/api/taxonomy?t=${Date.now()}`, { cache: 'no-store' }); const d=await r.json(); if (d.taxonomy) setTaxonomy(d.taxonomy); } catch {}
  }
  async function loadSlides(s=session) {
    try { const r=await fetch(`/api/hero-slides?password=${encodeURIComponent(s)}`); const d=await r.json(); setSlides(d.slides||[]); } catch {}
  }
  async function loadPicks() {
    try { const r=await fetch('/api/homepage-picks'); const d=await r.json(); setPicks(d.picks||{featured:[],newArrivals:[]}); } catch {}
  }
  async function savePicks() {
    setLoading(true);
    try {
      const r = await fetch('/api/homepage-picks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...picks})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast('✓ Homepage picks saved!','success');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }
  async function loadIgPosts() {
    try { const r=await fetch('/api/ig-posts'); const d=await r.json(); setIgPosts(d.posts||[]); } catch {}
  }
  async function saveIgPosts(next) {
    try {
      const r = await fetch('/api/ig-posts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,posts:next})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      setIgPosts(d.posts); showToast('✓ Instagram posts updated!','success');
    } catch(e) { showToast(e.message,'error'); }
  }
  function addIgPost() {
    const url = igPostInput.trim();
    if (!url) return;
    if (igPosts.length >= 6) { showToast('Only 6 posts can be featured at once.','error'); return; }
    saveIgPosts([...igPosts, { url, image: igImageInput.trim() }]); setIgPostInput(''); setIgImageInput('');
  }
  function removeIgPost(url) { saveIgPosts(igPosts.filter(p=>p.url!==url)); }

  async function loadSaleBar() {
    try {
      const r = await fetch('/api/sale-bar?t=' + Date.now());
      const d = await r.json();
      if (d.saleBar) setSaleBar(d.saleBar);
    } catch {}
  }
  async function saveSaleBar(override = null) {
    setSaleBarSaving(true);
    try {
      const dataToSave = override || saleBar;
      const r = await fetch('/api/sale-bar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, saleBar: dataToSave }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to save sale bar.');
      setSaleBar(d.saleBar);
      showToast(override && !override.enabled ? 'Sale bar removed / disabled.' : '✓ Sale bar settings saved!', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setSaleBarSaving(false);
    }
  }

  async function loadCurrencies(s = session) {
    try {
      const r = await fetch('/api/currencies?all=1', {
        headers: { 'x-admin-password': s },
      });
      const d = await r.json();
      if (d && Array.isArray(d.currencies)) {
        setCurrencies(d.currencies);
        setCurrencyLastUpdated(d.lastUpdated || null);
      }
    } catch (e) {
      console.error('loadCurrencies error:', e);
    }
  }

  async function updateCurrenciesFromFrankfurter() {
    setCurrencySyncing(true);
    try {
      const r = await fetch('/api/admin/currencies/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session }),
      });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error || 'Failed to update exchange rates.');
      setCurrencies(d.currencies || []);
      setCurrencyLastUpdated(d.lastUpdated || null);
      setCurrencyRateDate(d.rateDate || '');
      showToast('✓ Exchange rates updated to match current exchange!', 'success');
    } catch (e) {
      showToast(e.message || 'Failed to update currencies', 'error');
    } finally {
      setCurrencySyncing(false);
    }
  }

  async function toggleCurrencyVisible(code, makeVisible) {
    setCurrencyToggling(prev => ({ ...prev, [code]: true }));
    try {
      const r = await fetch('/api/admin/currencies/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, code, visible: makeVisible }),
      });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error || 'Failed to toggle visibility.');
      setCurrencies(d.currencies || []);
      showToast(makeVisible ? `✓ ${code} is now visible to customers.` : `✓ ${code} is now hidden.`, 'success');
    } catch (e) {
      showToast(e.message || 'Failed to change visibility', 'error');
    } finally {
      setCurrencyToggling(prev => ({ ...prev, [code]: false }));
    }
  }

  async function loadHomeCats() {
    try {
      const r = await fetch('/api/homepage-categories');
      const d = await r.json();
      const raw = d.categories ?? [];
      const normalized = raw.map(c => {
        if (typeof c === 'string') return { name: c, ar: getCategoryArabic(c) };
        return { name: c?.name || '', ar: c?.ar || getCategoryArabic(c?.name || '') };
      }).filter(c => c.name);
      setHomeCats(normalized);
    } catch { setHomeCats([]); }
  }
  async function saveHomeCats() {
    setHomeCatsSaving(true);
    try {
      const r = await fetch('/api/homepage-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, categories: homeCats }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      showToast('✓ "Browse by Topic" saved!', 'success');
    } catch(e) { showToast(e.message, 'error'); }
    finally { setHomeCatsSaving(false); }
  }

  async function addTaxonomyOption(field, value) {
    try {
      const r = await fetch('/api/taxonomy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,field,value})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to add option.');
      setTaxonomy(d.taxonomy);
      showToast(`✓ Added "${value}".`,'success');
    } catch(e) { showToast(e.message,'error'); }
  }

  async function renameCategory(oldName, newName) {
    const clean = String(newName || '').trim();
    if (!clean || clean === oldName) {
      setEditingCategory(null);
      return;
    }
    setCategorySaving(true);
    try {
      const r = await fetch('/api/categories/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, oldName, newName: clean }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to rename.');
      if (d.taxonomy) setTaxonomy(d.taxonomy);
      await loadBooks();
      setEditingCategory(null);
      setCategoryInput('');
      showToast(`✓ Renamed "${oldName}" → "${clean}" (${d.count || 0} books updated)`, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setCategorySaving(false);
    }
  }
  async function deleteCategory(name, bookCount) {
    const msg = bookCount > 0
      ? `Delete "${name}"? It will be removed from ${bookCount} ${bookCount === 1 ? 'book' : 'books'} (reassigned to "General" if it was their only category). This cannot be undone.`
      : `Delete "${name}"? This cannot be undone.`;
    if (!confirm(msg)) return;
    setCategorySaving(true);
    try {
      const r = await fetch('/api/categories/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, name }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to delete.');
      if (d.taxonomy) setTaxonomy(d.taxonomy);
      await loadBooks();
      showToast(`✓ Deleted "${name}" (${d.count || 0} books updated)`, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setCategorySaving(false);
    }
  }
  async function addCategory(name) {
    const clean = String(name || '').trim();
    if (!clean) return;
    if (taxonomy.categories.some(c => c.toLowerCase() === clean.toLowerCase())) {
      showToast(`"${clean}" already exists.`, 'error');
      return;
    }
    setCategorySaving(true);
    try {
      const r = await fetch('/api/taxonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, field: 'categories', value: clean }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to add category.');
      if (d.taxonomy) setTaxonomy(d.taxonomy);
      setAddingCategory(false);
      setNewCategoryInput('');
      showToast(`✓ Added "${clean}".`, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setCategorySaving(false);
    }
  }
  function getOrderStatus(o) {
    if (o.status) return o.status;
    return o.fulfilled ? 'fulfilled' : 'pending';
  }

  async function updateOrderStatus(orderRef, status) {
    try {
      const r = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, orderRef, status }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      const label = status === 'fulfilled' ? 'fulfilled' : status === 'cancelled' ? 'cancelled' : 'pending';
      showToast(`Order marked as ${label}.`, 'success');
      await loadOrders();
    } catch (e) {
      showToast(e.message || 'Failed.', 'error');
    }
  }

  async function toggleOrderFulfilled(orderRef, fulfilled) {
    return updateOrderStatus(orderRef, fulfilled ? 'fulfilled' : 'pending');
  }

  async function saveOrderNote(orderRef, adminNote) {
    try {
      const r = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, orderRef, adminNote }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed');
      showToast('Order note saved.', 'success');
      setEditingNoteRef(null);
      setNoteInput('');
      await loadOrders();
    } catch (e) {
      showToast(e.message || 'Failed to save note.', 'error');
    }
  }
  async function delOrder(orderRef) {
    if (!confirm('Delete this order record?')) return;
    try {
      await fetch('/api/orders',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,orderRef})});
      showToast('Order deleted.'); await loadOrders();
    } catch { showToast('Failed.','error'); }
  }

  async function openEditBook(slug) {
    setLoading(true);
    try {
      const r=await fetch(`/api/books/${slug}`); const d=await r.json();
      if (d.book) {
        setEditSlug(slug);
        const cats = getBookCategories(d.book);
        setForm({
          title:d.book.title||'',author:d.book.author||'',translator:d.book.translator||'',publisher:d.book.publisher||'',
          sku:d.book.sku||'',language:d.book.language||'Arabic',
          category:cats[0]||'Aqeedah',categories:cats.length?cats:['Aqeedah'],description:d.book.description||'',
          volumes:d.book.volumes??'',binding:d.book.binding||'Hardcover',pages:d.book.pages||'',
          edition:d.book.edition||'',dimensions:d.book.dimensions||'',weight:d.book.weight||'',
          mrp:d.book.mrp||'',price:d.book.price||'',offerType:d.book.offerType||'',
          stockCount:d.book.stockCount??'',inStock:d.book.inStock!==false,comingSoon:Boolean(d.book.comingSoon),visible:d.book.visible!==false,
          tags:d.book.tags||[],coverUrl:d.book.coverUrl||'',coverThumb:d.book.coverThumb||'',gallery:d.book.gallery||[],
        });
        const orig = { author:d.book.author||'', translator:d.book.translator||'', publisher:d.book.publisher||'' };
        setOrigNames(orig); setRenameInputs(orig);
        setImgMode('url'); setSlugInput(slug); setView('bookEditor');
        // Older books may have a data-URL cover but no thumbnail yet — backfill
        // one quietly so the next save also shrinks this book's footprint in
        // the shared list, instead of only new uploads benefiting.
        if (d.book.coverUrl?.startsWith('data:') && !d.book.coverThumb) {
          makeThumbFromDataUrl(d.book.coverUrl).then(thumb => f('coverThumb', thumb)).catch(() => {});
        }
      }
    } catch { showToast('Failed to load.','error'); }
    finally { setLoading(false); }
  }

  function openReorder(type = 'books') {
    setReorderType(type);
    if (type === 'books') {
      const sorted = [...books].sort((a,b)=>(a.order ?? new Date(a.createdAt).getTime()) - (b.order ?? new Date(b.createdAt).getTime()));
      setReorderList(sorted);
    } else if (type === 'bundles') {
      setReorderList([...bundles]);
    } else if (type === 'accessories') {
      setReorderList([...accessories]);
    } else if (type === 'clothing') {
      setReorderList([...clothing]);
    } else if (type === 'ebooks') {
      const sorted = [...ebooks].sort((a,b)=>(a.order ?? new Date(a.createdAt).getTime()) - (b.order ?? new Date(b.createdAt).getTime()));
      setReorderList(sorted);
    }
    setPositionInputs({});
    setView('reorderView');
  }
  function dragDrop(dropIdx) {
    if (dragIdx === null || dragIdx === dropIdx) return;
    const next = [...reorderList];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(dropIdx, 0, moved);
    setReorderList(next); setDragIdx(null); setPositionInputs({});
  }
  async function saveReorder() {
    setReorderSaving(true);
    try {
      if (reorderType === 'books') {
        const r = await fetch('/api/books/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,slugs:reorderList.map(b=>b.slug)})});
        if (!r.ok) throw new Error((await r.json()).error||'Failed');
        showToast('✓ Book order saved!','success'); await loadBooks(); setView('dashboard'); setTab('books');
      } else if (reorderType === 'bundles') {
        const r = await fetch('/api/bundles/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,ids:reorderList.map(b=>b.id)})});
        if (!r.ok) throw new Error((await r.json()).error||'Failed');
        showToast('✓ Combos order saved!','success'); await loadBundles(); setView('dashboard'); setTab('bundles');
      } else if (reorderType === 'accessories') {
        const r = await fetch('/api/accessories/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,ids:reorderList.map(a=>a.id)})});
        if (!r.ok) throw new Error((await r.json()).error||'Failed');
        showToast('✓ Accessories order saved!','success'); await loadAccessories(); setView('dashboard'); setTab('accessories');
      } else if (reorderType === 'clothing') {
        const r = await fetch('/api/clothing/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,ids:reorderList.map(c=>c.id)})});
        if (!r.ok) throw new Error((await r.json()).error||'Failed');
        showToast('✓ Clothing order saved!','success'); await loadClothing(); setView('dashboard'); setTab('clothing');
      } else if (reorderType === 'ebooks') {
        const r = await fetch('/api/ebooks/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,slugs:reorderList.map(b=>b.slug)})});
        if (!r.ok) throw new Error((await r.json()).error||'Failed');
        showToast('✓ E-Book order saved!','success'); await loadEbooks(); setView('dashboard'); setTab('ebooks');
      }
    } catch(e) { showToast(e.message,'error'); }
    finally { setReorderSaving(false); }
  }

  async function saveCategoryOrder(newCats) {
    setCatReorderSaving(true);
    try {
      const r = await fetch('/api/taxonomy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: session, field: 'categories', values: newCats }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to save order.');
      if (d.taxonomy) setTaxonomy(d.taxonomy);
      showToast('✓ Category order saved! Changes reflect in dropdown & filters.', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setCatReorderSaving(false);
    }
  }

  function moveCategory(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= taxonomy.categories.length) return;
    const next = [...taxonomy.categories];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    saveCategoryOrder(next);
  }

  function catDragDrop(dropIdx) {
    if (catDragIdx === null || catDragIdx === dropIdx) return;
    const next = [...taxonomy.categories];
    const [moved] = next.splice(catDragIdx, 1);
    next.splice(dropIdx, 0, moved);
    setCatDragIdx(null);
    saveCategoryOrder(next);
  }

  async function renameSlug() {
    if (!slugInput.trim() || slugInput === editSlug) return;
    setSlugSaving(true);
    try {
      const r = await fetch(`/api/books/${editSlug}/rename`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,newSlug:slugInput})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ URL changed to /book/${d.newSlug}`,'success');
      setEditSlug(d.newSlug); setSlugInput(d.newSlug);
      await loadBooks();
    } catch(e) { showToast(e.message,'error'); }
    finally { setSlugSaving(false); }
  }

  const RENAME_ENDPOINTS = { author:'/api/authors/rename', translator:'/api/translators/rename', publisher:'/api/publishers/rename' };
  async function renameField(field, oldNameVal, newNameVal) {
    const oldName = oldNameVal || origNames[field];
    const newName = (newNameVal !== undefined ? newNameVal : renameInputs[field])?.trim();
    if (!newName || newName === oldName) return;
    const saveKey = `${field}-${oldName}`;
    setRenameSaving(p=>({...p,[saveKey]:true,[field]:true}));
    try {
      const r = await fetch(RENAME_ENDPOINTS[field],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,oldName,newName})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ Renamed across ${d.count} book${d.count===1?'':'s'}!`,'success');
      // Update form value
      const curVal = form[field] || '';
      const parts = curVal.split(',').map(s=>s.trim()).filter(Boolean);
      const nextVal = parts.length ? parts.map(p => p.toLowerCase() === oldName.toLowerCase() ? newName : p).join(', ') : newName;
      f(field, nextVal);
      setOrigNames(p => {
        const pVal = p[field] || '';
        const pParts = pVal.split(',').map(s=>s.trim()).filter(Boolean);
        const pNext = pParts.length ? pParts.map(x => x.toLowerCase() === oldName.toLowerCase() ? newName : x).join(', ') : newName;
        return { ...p, [field]: pNext };
      });
      await loadBooks();
    } catch(e) { showToast(e.message,'error'); }
    finally { setRenameSaving(p=>({...p,[saveKey]:false,[field]:false})); }
  }

  async function renameBundleSlug() {
    if (!bundleSlugInput.trim() || bundleSlugInput === editBundleSlug) return;
    setBundleSlugSaving(true);
    try {
      const r = await fetch(`/api/bundles/${editBundleId}/rename`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,newSlug:bundleSlugInput})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed to rename.');
      showToast(`✓ URL changed to /combo/${d.newSlug}`,'success');
      setEditBundleSlug(d.newSlug); setBundleSlugInput(d.newSlug);
      await loadBundles();
    } catch(e) { showToast(e.message,'error'); }
    finally { setBundleSlugSaving(false); }
  }

  async function openEditBundle(id) {
    setLoading(true);
    try {
      const r=await fetch(`/api/bundles/${id}`); const d=await r.json();
      if (d.bundle) {
        setEditBundleId(id);
        const currentSlug = d.bundle.slug || d.bundle.id;
        setEditBundleSlug(currentSlug);
        setBundleSlugInput(currentSlug);
        setBundleForm({
          name:d.bundle.name||'',description:d.bundle.description||'',sku:d.bundle.sku||'',
          bookSlugs:d.bundle.bookSlugs||[],totalMrp:d.bundle.totalMrp||'',
          bundlePrice:d.bundle.bundlePrice||'',offerType:d.bundle.offerType??'',
          stockCount:d.bundle.stockCount||'',active:d.bundle.active!==false,
        });
        setBundleBookSearch(''); setBundleBookPage(1);
        setView('bundleEditor');
      }
    } catch { showToast('Failed to load.','error'); }
    finally { setLoading(false); }
  }

  async function openEditSlide(slide) {
    setEditSlideId(slide.id);
    setSlideForm({
      mode: slide.mode || 'book', bookSlug: slide.bookSlug || '', imageUrl: slide.imageUrl || '',
      eyebrow: slide.eyebrow || '', title: slide.title || '', subtitle: slide.subtitle || '',
      ctaLabel: slide.ctaLabel || '', ctaUrl: slide.ctaUrl || '', active: slide.active !== false,
    });
    setSlideImgMode('url');
    setView('slideEditor');
  }

  function missingBookFields() {
    return MANDATORY_BOOK_FIELDS.filter(k => {
      if (form.comingSoon && (k === 'price' || k === 'stockCount')) return false;
      if (k === 'category') {
        const cats = getBookCategories(form);
        return cats.length === 0;
      }
      return !String(form[k] ?? '').trim();
    }).map(k => FIELD_LABELS[k] || k);
  }

  async function saveBook() {
    const missing = missingBookFields();
    if (missing.length) { showToast(`Please fill in: ${missing.join(', ')}.`,'error'); return; }
    setLoading(true);
    try {
      const r = editSlug
        ? await fetch(`/api/books/${editSlug}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...form})})
        : await fetch('/api/books',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...form})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editSlug?'✓ Book updated!':'✓ Book added!','success');
      await loadBooks(); setView('dashboard'); setTab('books');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }

  async function saveBundle() {
    if (!bundleForm.name.trim()) { showToast('Combo name is required.','error'); return; }
    if (bundleForm.bookSlugs.length < 2) { showToast('Select at least 2 books.','error'); return; }
    setLoading(true);
    try {
      const payload = editBundleId ? { ...bundleForm, slug: editBundleSlug } : bundleForm;
      const r = editBundleId
        ? await fetch(`/api/bundles/${editBundleId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...payload})})
        : await fetch('/api/bundles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...bundleForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editBundleId?'✓ Combo updated!':'✓ Combo created!','success');
      await loadBundles(); setView('dashboard'); setTab('bundles');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }

  async function saveSlide() {
    if (slideForm.mode === 'book' && !slideForm.bookSlug) { showToast('Select a book to feature.','error'); return; }
    if (slideForm.mode === 'custom' && !slideForm.imageUrl.trim()) { showToast('An image is required for a custom slide.','error'); return; }
    if (slideForm.mode === 'custom' && !slideForm.title.trim()) { showToast('Title is required for a custom slide.','error'); return; }
    setLoading(true);
    try {
      const r = editSlideId
        ? await fetch(`/api/hero-slides/${editSlideId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...slideForm})})
        : await fetch('/api/hero-slides',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,...slideForm})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(editSlideId?'✓ Slide updated!':'✓ Slide added!','success');
      await loadSlides(); setView('dashboard'); setTab('slides');
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }

  async function delBook(slug) {
    if (!confirm('Delete this book?')) return;
    try {
      await fetch(`/api/books/${slug}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})});
      showToast('Book deleted.'); await loadBooks();
    } catch { showToast('Failed.','error'); }
  }

  async function delBundle(id) {
    if (!confirm('Delete this combo?')) return;
    try {
      await fetch(`/api/bundles/${id}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})});
      showToast('Combo deleted.'); await loadBundles();
    } catch { showToast('Failed.','error'); }
  }

  async function toggleBundleActive(id, active) {
    try {
      await fetch(`/api/bundles/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,active})});
      await loadBundles(); showToast(active?'Combo activated.':'Combo hidden.','success');
    } catch { showToast('Failed.','error'); }
  }

  async function toggleBookVisible(slug, visible) {
    try {
      await fetch(`/api/books/${slug}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,visible})});
      await loadBooks(); showToast(visible?'Book shown on site.':'Book hidden from site.','success');
    } catch { showToast('Failed.','error'); }
  }

  async function delSlide(id) {
    if (!confirm('Delete this slide?')) return;
    try {
      await fetch(`/api/hero-slides/${id}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})});
      showToast('Slide deleted.'); await loadSlides();
    } catch { showToast('Failed.','error'); }
  }

  async function toggleSlideActive(id, active) {
    try {
      await fetch(`/api/hero-slides/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,active})});
      await loadSlides(); showToast(active?'Slide shown on homepage.':'Slide hidden.','success');
    } catch { showToast('Failed.','error'); }
  }

  async function moveSlide(id, dir) {
    const ordered = [...slides].sort((a,b)=>(a.order??0)-(b.order??0));
    const idx = ordered.findIndex(s=>s.id===id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return;
    const a = ordered[idx], b = ordered[swapIdx];
    try {
      await Promise.all([
        fetch(`/api/hero-slides/${a.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,order:b.order??0})}),
        fetch(`/api/hero-slides/${b.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,order:a.order??0})}),
      ]);
      await loadSlides();
    } catch { showToast('Failed to reorder.','error'); }
  }

  // Uploaded images get resized + re-compressed in the browser before we ever
  // store them. The book's own record (mn_book:{slug}) can comfortably hold a
  // full-quality cover — it's fetched one at a time. The shared list
  // (mn_books_meta), on the other hand, is fetched in full on every page that
  // shows books (home, /books, category/author pages, filtering...), so it
  // duplicates every book's cover into ONE Redis value. Even with each cover
  // capped at ~300KB, a growing catalog eventually pushes that single shared
  // value past Redis's request-size limit and breaks saving for every book,
  // not just the one being edited (this has already happened once — see
  // cleanup-meta/route.js). Capping each item's byte size doesn't fix that:
  // it only raises how many books it takes to hit the wall again.
  //
  // So instead of storing a scaled-down copy of the same cover in the shared
  // list, we generate a genuinely tiny thumbnail (COVER_THUMB_*, a few KB
  // regardless of how detailed the source photo is) just for that list, and
  // keep the full-quality image only in the per-book record. That bounds the
  // shared list's growth per book to a near-constant, small amount no matter
  // how many books exist.
  const MAX_DIMENSION  = 500;   // px, longest side — sharp for the book's own page
  const JPEG_QUALITY   = 0.70;
  const MAX_IMG_MB     = 0.6;   // hard safety cap — reject rather than upload above this
  // The thumbnail starts reasonably sharp (good enough for a grid card) and,
  // for the rare cover that doesn't compress well at that size, steps down
  // until it's safely under THUMB_MAX_CHARS — a hard ceiling per book so the
  // shared list's total size stays predictable no matter how detailed a
  // cover photo is or how many books exist.
  const THUMB_STEPS = [
    [220, 0.6], [220, 0.45],
    [180, 0.5], [180, 0.35],
    [140, 0.4], [100, 0.35],
  ];
  const THUMB_MAX_CHARS = 40000; // ~30KB raw — worst case per book in the shared list

  function drawToDataUrl(img, dimension, quality) {
    let width = img.naturalWidth || img.width || 0;
    let height = img.naturalHeight || img.height || 0;
    if (!width || !height) return '';
    if (width > dimension || height > dimension) {
      if (width > height) { height = Math.round(height * (dimension / width)); width = dimension; }
      else { width = Math.round(width * (dimension / height)); height = dimension; }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  }

  function drawThumb(img) {
    let result = drawToDataUrl(img, THUMB_STEPS[0][0], THUMB_STEPS[0][1]);
    for (let i = 1; i < THUMB_STEPS.length && result.length > THUMB_MAX_CHARS; i++) {
      const [dimension, quality] = THUMB_STEPS[i];
      result = drawToDataUrl(img, dimension, quality);
    }
    return result;
  }

  // Resolves { full, thumb }: `full` is a good-quality copy for the book's
  // own page, `thumb` is a tiny, size-bounded copy safe to duplicate into
  // the shared list.
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Image processing timed out.')), 8000);
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        try {
          const full  = drawToDataUrl(img, MAX_DIMENSION, JPEG_QUALITY);
          const thumb = drawThumb(img);
          if (!full) throw new Error('Could not draw image');
          resolve({ full, thumb: thumb || '' });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => { clearTimeout(timer); URL.revokeObjectURL(url); reject(new Error('Could not read image.')); };
      img.src = url;
    });
  }

  // For books saved before coverThumb existed (or whose thumb never made it
  // into the shared list): backfills a thumbnail from the already-stored
  // cover so re-saving the book also shrinks its footprint in mn_books_meta.
  function makeThumbFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 8000);
      const img = new Image();
      img.onload = () => {
        clearTimeout(timer);
        try {
          resolve(drawThumb(img));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => { clearTimeout(timer); reject(new Error('Could not read image.')); };
      img.src = dataUrl;
    });
  }

  function readFileRaw(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = ev => resolve(ev.target.result);
      r.onerror = () => reject(new Error('Could not read file.'));
      r.readAsDataURL(file);
    });
  }

  async function readImgFile(file, onDone) {
    if (!file) return;
    let full, thumb;
    try {
      ({ full, thumb } = await compressImage(file));
    } catch {
      // Compression can fail on formats the browser can't decode into an
      // <img>/canvas (e.g. HEIC straight off an iPhone camera). Rather than
      // block the upload entirely, fall back to storing it as-is — but then
      // we also can't derive a thumbnail from it, so the shared list won't
      // get a copy of this one (the book's own page still shows it fine).
      try { full = await readFileRaw(file); thumb = ''; }
      catch { showToast('Failed to read this image. Try a different file (JPG or PNG).','error'); return; }
    }
    const approxBytes = full.length * 0.75; // base64 → raw byte estimate
    if (approxBytes > MAX_IMG_MB * 1024 * 1024) {
      showToast(`Image too large (max ${MAX_IMG_MB}MB). Try a smaller photo, or one in JPG/PNG format.`,'error');
      return;
    }
    onDone(full, thumb);
  }
  function handleImg(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    readImgFile(file, (full, thumb) => {
      setForm(p => ({ ...p, coverUrl: full, coverThumb: thumb }));
    });
  }
  function handleSlideImg(e) {
    const file=e.target.files?.[0];
    readImgFile(file, full=>sf('imageUrl',full));
  }

  async function cleanupMeta() {
    if (!confirm('Run a one-time cleanup to fix oversized book cover images that may be causing save failures?')) return;
    setLoading(true);
    try {
      const r = await fetch('/api/admin/cleanup-meta',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})});
      const d = await r.json();
      if (!r.ok) throw new Error(d.error||'Failed');
      showToast(d.trimmed > 0 ? `✓ Fixed ${d.trimmed} oversized cover${d.trimmed===1?'':'s'} out of ${d.total} books.` : '✓ No oversized covers found — nothing to fix.','success');
      await loadBooks();
    } catch(e) { showToast(e.message,'error'); }
    finally { setLoading(false); }
  }

  function exportBooksCsv() {
    const cols = ['slug','sku','title','author','translator','publisher','category','language','binding','volumes','pages','edition','dimensions','weight','mrp','price','offerType','stockCount','inStock','tags','coverUrl','createdAt'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
    const rows = [cols.join(',')].concat(
      books.map(b => cols.map(c => esc(Array.isArray(b[c]) ? b[c].join('|') : b[c])).join(','))
    );
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `maktabah-an-noor-books-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function toggleTag(tag) { f('tags',form.tags.includes(tag)?form.tags.filter(t=>t!==tag):[...form.tags,tag]); }
  function addGalleryUrl(url) {
    if (!url?.trim()) return;
    f('gallery', [...(form.gallery||[]), url.trim()]);
  }
  function removeGalleryUrl(idx) {
    f('gallery', form.gallery.filter((_,i) => i !== idx));
  }
  function moveGalleryUrl(fromIdx, toIdx) {
    const list = [...(form.gallery || [])];
    if (toIdx < 0 || toIdx >= list.length) return;
    const [item] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, item);
    f('gallery', list);
  }
  async function handleGalleryFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';
    for (const file of files) {
      await new Promise(resolve => {
        readImgFile(file, (full) => {
          if (full) {
            setForm(p => ({ ...p, gallery: [...(p.gallery || []), full] }));
          }
          resolve();
        });
      });
    }
  }
  function toggleBookInBundle(slug) {
    const s = bundleForm.bookSlugs;
    const next = s.includes(slug) ? s.filter(x=>x!==slug) : [...s,slug];
    bf('bookSlugs', next);
    // Auto-calc total MRP from selected books
    const selected = books.filter(b => next.includes(b.slug));
    const total = selected.reduce((acc,b) => acc + (b.mrp || b.price || 0), 0);
    if (total > 0) bf('totalMrp', total);
  }

  const filteredBooks = useMemo(()=>{
    return books.filter(b=>!search||b.title?.toLowerCase().includes(search.toLowerCase())||b.author?.toLowerCase().includes(search.toLowerCase()));
  },[books,search]);
  const totalBookPages = Math.max(1, Math.ceil(filteredBooks.length / BOOK_PAGE_SIZE));
  const pagedBooks = useMemo(()=>filteredBooks.slice((bookPage-1)*BOOK_PAGE_SIZE, bookPage*BOOK_PAGE_SIZE),[filteredBooks,bookPage]);

  function toggleSelect(slug) {
    setSelected(prev => { const next = new Set(prev); next.has(slug) ? next.delete(slug) : next.add(slug); return next; });
  }
  function toggleSelectAllVisible() {
    setSelected(prev => {
      const allSelected = pagedBooks.every(b => prev.has(b.slug));
      const next = new Set(prev);
      pagedBooks.forEach(b => allSelected ? next.delete(b.slug) : next.add(b.slug));
      return next;
    });
  }
  async function bulkDelete() {
    if (selected.size === 0) return;
    if (!confirm(`Delete ${selected.size} selected book(s)? This cannot be undone.`)) return;
    setLoading(true);
    try {
      await Promise.all([...selected].map(slug =>
        fetch(`/api/books/${slug}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session})})
      ));
      setSelected(new Set());
      await loadBooks();
      showToast('Selected books deleted.','success');
    } catch { showToast('Some deletes failed.','error'); }
    finally { setLoading(false); }
  }
  async function bulkMarkOutOfStock() {
    if (selected.size === 0) return;
    setLoading(true);
    try {
      await Promise.all([...selected].map(slug =>
        fetch(`/api/books/${slug}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:session,stockCount:0})})
      ));
      setSelected(new Set());
      await loadBooks();
      showToast('Marked as out of stock.','success');
    } catch { showToast('Some updates failed.','error'); }
    finally { setLoading(false); }
  }
  const stats = useMemo(()=>({
    total:books.length,inStock:books.filter(b=>b.inStock).length,
    out:books.filter(b=>!b.inStock).length,cats:[...new Set(books.flatMap(b=>getBookCategories(b)))].length,
    bundles:bundles.length,pendingOrders:orders.filter(o=>getOrderStatus(o)==='pending').length,
  }),[books,bundles,orders]);

  const Btn = ({children,onClick,disabled,variant='primary',small,style:sx={}}) => {
    const base={padding:small?'8px 16px':'11px 22px',border:'none',borderRadius:30,fontSize:small?11:12,fontWeight:500,letterSpacing:.6,textTransform:'uppercase',cursor:'pointer',transition:'all .2s',fontFamily:"'DM Sans',sans-serif",...sx};
    const v={primary:{...base,background:'#1b4332',color:'#fff'},gold:{...base,background:'#b8965a',color:'#fff'},ghost:{...base,background:'transparent',border:'1.5px solid rgba(27,67,50,0.2)',color:'#1b4332'},danger:{...base,background:'transparent',border:'1.5px solid rgba(180,60,60,0.25)',color:'#b44'}};
    return <button style={v[variant]} onClick={onClick} disabled={disabled}>{children}</button>;
  };

  /* ── BOOK EDITOR ── */
  if (view==='bookEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',backdropFilter:'blur(12px)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Image src="/logo.png" alt="Logo" width={36} height={36} style={{height:36,width:'auto'}}/>
          <div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editSlug?'Edit Book':'Add New Book'}</div>
            <div style={{fontSize:10,color:'#b8965a',letterSpacing:'1.5px',textTransform:'uppercase'}}>Admin Panel</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveBook} disabled={loading}>{loading?'Saving…':editSlug?'Save Changes':'Add Book'}</Btn>
        </div>
      </header>
      <div style={{position:'relative',zIndex:1,maxWidth:900,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>

        {/* Titles */}
        <Card title="Book Information">
          <div style={{marginBottom:16}}>
            <Label>Title *</Label>
            <FInput value={form.title} onChange={e=>f('title',e.target.value)} placeholder="e.g. Sahih Al-Bukhari"/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label hint="Type name and press Enter or comma">Author(s)</Label><MultiTagInput value={form.author} onChange={val=>f('author',val)} placeholder="e.g. Imam Al-Bukhari"/></div>
            <div><Label hint="Type name and press Enter or comma">Translator(s)</Label><MultiTagInput value={form.translator} onChange={val=>f('translator',val)} placeholder="e.g. Muhsin Khan"/></div>
            <div><Label hint="Optional">Publisher</Label><FInput value={form.publisher} onChange={e=>f('publisher',e.target.value)} placeholder="e.g. Darussalam"/></div>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label hint="Optional · unique product code">SKU / Book Code</Label><FInput value={form.sku} onChange={e=>f('sku',e.target.value)} placeholder="e.g. HAD-001"/></div>
            <div><Label>Language *</Label><TaxonomySelect value={form.language} onChange={e=>f('language',e.target.value)} options={taxonomy.languages} onAddOption={v=>addTaxonomyOption('languages',v)}/></div>
          </div>
          <div>
            <Label hint="Select one or more categories">Categories *</Label>
            <TaxonomyMultiSelect
              selected={form.categories || (form.category ? [form.category] : [])}
              onChange={cats => {
                setForm(p => ({ ...p, categories: cats, category: cats[0] || '' }));
              }}
              options={taxonomy.categories}
              onAddOption={v => addTaxonomyOption('categories', v)}
            />
          </div>
        </Card>

        {editSlug && (
          <Card title="URL Slug">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              This is the book's web address: yoursite.com/book/<b>{editSlug}</b>. Changing it updates every link on the site automatically (combos, homepage picks, hero slides) — but any old link already shared (e.g. on Instagram) will stop working.
            </p>
            <div style={{display:'flex',gap:8}}>
              <div style={{flex:1}}><FInput value={slugInput} onChange={e=>setSlugInput(e.target.value.toLowerCase())} placeholder="book-slug"/></div>
              <Btn onClick={renameSlug} disabled={slugSaving || !slugInput.trim() || slugInput===editSlug}>{slugSaving?'Saving…':'Change URL'}</Btn>
            </div>
          </Card>
        )}

        {editSlug && (
          <Card title="Rename Author / Translator / Publisher">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              These names aren't unique to this book — renaming one updates it across <b>every book</b> that shares it (and their /author, /translator, /publisher pages). Use this to fix a typo or spelling consistently.
            </p>
            {(() => {
              const renameItems = [];
              if (origNames.author) {
                const authors = origNames.author.split(',').map(s => s.trim()).filter(Boolean);
                authors.forEach((a, idx) => {
                  renameItems.push({ field:'author', oldVal: a, label: authors.length > 1 ? `Author (${idx+1})` : 'Author', key: `author-${a}` });
                });
              }
              if (origNames.translator) {
                const trans = origNames.translator.split(',').map(s => s.trim()).filter(Boolean);
                trans.forEach((t, idx) => {
                  renameItems.push({ field:'translator', oldVal: t, label: trans.length > 1 ? `Translator (${idx+1})` : 'Translator', key: `translator-${t}` });
                });
              }
              if (origNames.publisher) {
                renameItems.push({ field:'publisher', oldVal: origNames.publisher, label:'Publisher', key:'publisher' });
              }

              if (renameItems.length === 0) {
                return <p style={{fontSize:12,color:'#a09890',margin:0}}>Fill in Author/Translator/Publisher above and save the book first.</p>;
              }

              return renameItems.map(({field, oldVal, label, key}) => (
                <div key={key} style={{display:'flex',gap:8,alignItems:'center',marginBottom:10}}>
                  <span style={{fontSize:11,color:'#a09890',width:90,flexShrink:0}}>{label}:</span>
                  <div style={{flex:1}}>
                    <FInput
                      value={renameInputs[key] ?? oldVal}
                      onChange={e=>setRenameInputs(p=>({...p,[key]:e.target.value}))}
                      placeholder={oldVal}
                    />
                  </div>
                  <Btn
                    variant="ghost"
                    onClick={() => renameField(field, oldVal, renameInputs[key]?.trim())}
                    disabled={renameSaving[key] || !renameInputs[key]?.trim() || renameInputs[key]?.trim() === oldVal}>
                    {renameSaving[key] ? '…' : 'Rename'}
                  </Btn>
                </div>
              ));
            })()}
          </Card>
        )}
        <Card title="Pricing & Availability">
          <div style={{marginBottom:18,padding:'14px 18px',background:form.comingSoon?'rgba(184,150,90,0.09)':'rgba(27,67,50,0.03)',borderRadius:12,border:`1.5px solid ${form.comingSoon?'rgba(184,150,90,0.35)':'rgba(27,67,50,0.1)'}`,display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
            <div style={{maxWidth:520}}>
              <div style={{fontSize:13,fontWeight:600,color:form.comingSoon?'#b8965a':'#1b4332',display:'flex',alignItems:'center',gap:8}}>
                <span>✦</span> Coming Soon Book
              </div>
              <div style={{fontSize:12,color:'#6b6460',marginTop:3,lineHeight:1.5}}>
                Mark this as an upcoming release. <b>No price or stock required.</b> It will be displayed with a &ldquo;Coming Soon&rdquo; badge on the storefront, and you can place it anywhere in the collection via Reorder.
              </div>
            </div>
            <label onClick={()=>f('comingSoon',!form.comingSoon)} style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer',userSelect:'none'}}>
              <div style={{width:46,height:26,borderRadius:13,background:form.comingSoon?'#b8965a':'rgba(27,67,50,0.18)',position:'relative',transition:'background .25s',flexShrink:0}}>
                <div style={{position:'absolute',top:3,left:form.comingSoon?23:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
              </div>
              <span style={{fontSize:12,fontWeight:600,color:form.comingSoon?'#b8965a':'#6b6460'}}>{form.comingSoon?'Coming Soon ON':'Coming Soon OFF'}</span>
            </label>
          </div>

          {!form.comingSoon ? (
            <>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr',gap:16,marginBottom:16}}>
                <div><Label hint="Optional · original / MRP">Actual Price (₹)</Label><FInput type="number" value={form.mrp} onChange={e=>f('mrp',e.target.value)} placeholder="350" prefix="₹"/></div>
                <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between'}}><Label>Sale Price (₹) *</Label><FInput type="number" value={form.price} onChange={e=>f('price',e.target.value)} placeholder="299" prefix="₹"/></div>
                <div><Label hint="Optional">Offer Type</Label>
                  <TaxonomySelect value={form.offerType} onChange={e=>f('offerType',e.target.value)} options={taxonomy.offerTypes} placeholder="None" onAddOption={v=>addTaxonomyOption('offerTypes',v)}/>
                </div>
                <div><Label hint="Exact pieces available">Stock Count *</Label><FInput type="number" min="0" value={form.stockCount} onChange={e=>f('stockCount',e.target.value)} placeholder="50"/></div>
              </div>
              {(form.mrp || form.price) && (
                <div style={{padding:'14px 16px',background:'rgba(27,67,50,0.04)',borderRadius:10,display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}}>
                  <span style={{fontSize:12,color:'#6b6460'}}>Preview:</span>
                  {form.mrp && form.price && form.mrp > form.price && <span style={{fontSize:14,color:'#a09890',textDecoration:'line-through'}}>₹{Number(form.mrp).toLocaleString('en-IN')}</span>}
                  {form.price && <span style={{fontSize:18,fontWeight:600,color:'#1b4332',fontFamily:"'Cormorant Garamond',serif"}}>₹{Number(form.price||form.mrp).toLocaleString('en-IN')}</span>}
                  {form.mrp && form.price && form.mrp > form.price && <span style={{fontSize:12,color:'#2d6a4f',background:'rgba(45,106,79,0.1)',padding:'3px 10px',borderRadius:10}}>{Math.round((1-form.price/form.mrp)*100)}% off</span>}
                  {form.offerType && <OfferBadge type={form.offerType}/>}
                </div>
              )}
            </>
          ) : (
            <div style={{padding:'14px 16px',background:'rgba(184,150,90,0.06)',borderRadius:10,border:'1px dashed rgba(184,150,90,0.3)',fontSize:12,color:'#6b6460',display:'flex',alignItems:'center',gap:10}}>
              <span style={{color:'#b8965a',fontSize:16}}>✦</span>
              <span>This book will not display any price or add-to-cart button. Visitors will see &ldquo;Coming Soon&rdquo; and can inquire via WhatsApp.</span>
            </div>
          )}
        </Card>

        {/* Details */}
        <Card title="Book Details">
          <div style={{marginBottom:16}}>
            <Label hint="Optional · separate paragraphs with a blank line · **bold** and *italic* supported">Short Description</Label>
            <textarea value={form.description} onChange={e=>f('description',e.target.value)} placeholder="2–3 lines about what this book covers…" rows={3}
              style={{width:'100%',padding:'12px 14px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:10,color:'#1a1712',fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none',resize:'vertical',lineHeight:1.65,transition:'border-color .2s'}}
              onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}/>
            {form.description && form.description.trim() ? (
              <div style={{marginTop:10,padding:'12px 14px',background:'rgba(27,67,50,0.03)',borderRadius:10,border:'1px solid rgba(27,67,50,0.1)'}}>
                <div style={{fontSize:10,letterSpacing:'1.5px',textTransform:'uppercase',color:'#b8965a',fontWeight:600,marginBottom:6,display:'flex',alignItems:'center',gap:6}}>
                  <span>✦</span> Formatted Preview
                </div>
                {renderDescription(form.description, { fontSize: 14.5, lineHeight: 1.6 })}
              </div>
            ) : null}
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label>Binding *</Label><FSelect value={form.binding} onChange={e=>f('binding',e.target.value)} options={BINDINGS} placeholder="— Select —"/></div>
            <div><Label hint="Optional">Volumes</Label><FInput type="number" value={form.volumes} onChange={e=>f('volumes',e.target.value)}/></div>
            <div><Label hint="Optional">Pages</Label><FInput type="number" value={form.pages} onChange={e=>f('pages',e.target.value)} placeholder="480"/></div>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16}}>
            <div><Label hint="Optional">Edition</Label><FInput value={form.edition} onChange={e=>f('edition',e.target.value)} placeholder="e.g. First Edition"/></div>
            <div><Label hint="Optional">Book Dimensions</Label><FInput value={form.dimensions} onChange={e=>f('dimensions',e.target.value)} placeholder="e.g. 24 x 17 cm"/></div>
            <div><Label hint="Optional">Weight</Label><FInput value={form.weight} onChange={e=>f('weight',e.target.value)} placeholder="e.g. 850 g"/></div>
          </div>
        </Card>

        {/* Cover */}
        <Card title="Cover Image">
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['url','upload'].map(m=>(
              <button key={m} onClick={()=>setImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${imgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:imgMode===m?'rgba(27,67,50,0.07)':'transparent',color:imgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='url'?'Paste URL':'Upload Image'}
              </button>
            ))}
          </div>
          {imgMode==='url'
            ? <FInput value={form.coverUrl.startsWith('data:')?'':form.coverUrl} onChange={e=>{f('coverUrl',e.target.value); f('coverThumb','');}} placeholder="https://… (image URL)"/>
            : (
              <div onClick={()=>fileRef.current?.click()} style={{border:`2px dashed rgba(27,67,50,0.15)`,borderRadius:12,padding:form.coverUrl?0:32,textAlign:'center',cursor:'pointer',overflow:'hidden',background:'#faf9f5'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.15)'}>
                {form.coverUrl?<img src={form.coverUrl} alt="Preview" style={{width:'100%',maxHeight:240,objectFit:'contain',borderRadius:10}} loading="lazy"/>:<><div style={{fontSize:13,color:'#6b6460',marginBottom:6}}>Click to upload cover image</div><div style={{fontSize:11,color:'#a09890'}}>JPG or PNG</div></>}
                <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleImg}/>
              </div>
            )
          }
          {form.coverUrl && <button onClick={()=>{f('coverUrl',''); f('coverThumb','');}} style={{marginTop:8,fontSize:11,color:'#a09890',background:'none',border:'none',cursor:'pointer',padding:0}}>✕ Remove image</button>}
        </Card>

        {/* Additional Images (Multiple Images) */}
        <Card title={`Additional Images (${(form.gallery || []).length})`}>
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 16px',lineHeight:1.6}}>
            Upload multiple photos (back cover, inner pages, table of contents, sample text). These will show as clickable preview thumbnails on the left-hand side of the main book cover.
          </p>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['upload','url'].map(m=>(
              <button key={m} onClick={()=>setGalleryImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${galleryImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:galleryImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:galleryImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='upload'?'Upload Photos (Multiple)':'Paste Image URL'}
              </button>
            ))}
          </div>

          {galleryImgMode==='upload' ? (
            <div onClick={()=>galleryFileRef.current?.click()} style={{border:'2px dashed rgba(27,67,50,0.18)',borderRadius:12,padding:'28px 20px',textAlign:'center',cursor:'pointer',background:'#faf9f5',transition:'border-color .2s'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.18)'}>
              <div style={{fontSize:24,color:'#1b4332',marginBottom:6}}>📸</div>
              <div style={{fontSize:13,fontWeight:500,color:'#1b4332',marginBottom:4}}>Click to upload multiple images</div>
              <div style={{fontSize:11,color:'#a09890'}}>Select 1 or more images (JPG or PNG)</div>
              <input ref={galleryFileRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={handleGalleryFiles}/>
            </div>
          ) : (
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <div style={{flex:1}}>
                <FInput value={galleryInput} onChange={e=>setGalleryInput(e.target.value)} placeholder="https://… (additional image URL)"/>
              </div>
              <button onClick={()=>{addGalleryUrl(galleryInput);setGalleryInput('');}} style={{padding:'0 20px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>+ Add</button>
            </div>
          )}

          {form.gallery?.length > 0 && (
            <div style={{marginTop:20}}>
              <Label hint="Drag or use arrows to adjust order. The first image displays directly beside the cover.">Uploaded Photos ({form.gallery.length})</Label>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))',gap:12,marginTop:8}}>
                {form.gallery.map((url,idx) => (
                  <div key={idx} style={{position:'relative',borderRadius:10,overflow:'hidden',border:'1.5px solid rgba(27,67,50,0.15)',background:'#f3f1ea',aspectRatio:'3/4',boxShadow:'0 2px 8px rgba(0,0,0,0.06)'}}>
                    <img src={url} alt={`Photo ${idx+1}`} style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>
                    <span style={{position:'absolute',top:4,left:4,background:'rgba(27,67,50,0.85)',color:'#fff',fontSize:10,fontWeight:600,padding:'2px 6px',borderRadius:6}}>#{idx+1}</span>
                    <button onClick={()=>removeGalleryUrl(idx)} title="Delete photo" style={{position:'absolute',top:4,right:4,width:22,height:22,borderRadius:'50%',border:'none',background:'rgba(180,40,40,0.85)',color:'#fff',fontSize:11,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
                    <div style={{position:'absolute',bottom:4,right:4,display:'flex',gap:4}}>
                      <button onClick={()=>moveGalleryUrl(idx,idx-1)} disabled={idx===0} title="Move left" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===0?'#888':'#fff',fontSize:10,cursor:idx===0?'default':'pointer'}}>◀</button>
                      <button onClick={()=>moveGalleryUrl(idx,idx+1)} disabled={idx===form.gallery.length-1} title="Move right" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===form.gallery.length-1?'#888':'#fff',fontSize:10,cursor:idx===form.gallery.length-1?'default':'pointer'}}>▶</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Tags */}
        <Card title="Tags & Visibility">
          <div style={{marginBottom:20}}>
            <Label>Tags</Label>
            <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:4}}>
              {TAGS.map(t=>(
                <label key={t} onClick={()=>toggleTag(t)} style={{padding:'7px 16px',borderRadius:20,border:`1.5px solid ${form.tags.includes(t)?'#1b4332':'rgba(27,67,50,0.15)'}`,background:form.tags.includes(t)?'rgba(27,67,50,0.07)':'transparent',color:form.tags.includes(t)?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',userSelect:'none'}}>
                  {t}
                </label>
              ))}
            </div>
          </div>
          <div style={{paddingTop:16,borderTop:'1px solid rgba(27,67,50,0.07)'}}>
            <Label hint="Hidden books stay in your catalog and are still reachable by direct link, but won't appear in the storefront's collection, search, filters, or homepage.">Storefront Visibility</Label>
            <label onClick={()=>f('visible',!form.visible)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content',marginTop:6}}>
              <div style={{width:44,height:26,borderRadius:13,background:form.visible?'#1b4332':'rgba(27,67,50,0.15)',position:'relative',transition:'background .25s',flexShrink:0}}>
                <div style={{position:'absolute',top:3,left:form.visible?20:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
              </div>
              <span style={{fontSize:14,color:form.visible?'#1b4332':'#6b6460'}}>{form.visible?'Visible (shown on site)':'Hidden (unlisted)'}</span>
            </label>
          </div>
        </Card>

        <div style={{display:'flex',gap:10,paddingTop:8}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveBook} disabled={loading}>{loading?'Saving…':editSlug?'Save Changes':'Add Book'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );

  /* ── EBOOK EDITOR ── */
  if (view==='ebookEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',backdropFilter:'blur(12px)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Image src="/logo.png" alt="Logo" width={36} height={36} style={{height:36,width:'auto'}}/>
          <div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editEbookSlug?'Edit E-Book':'Add New E-Book'}</div>
            <div style={{fontSize:10,color:'#b8965a',letterSpacing:'1.5px',textTransform:'uppercase'}}>Admin Panel</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveEbook} disabled={loading}>{loading?'Saving…':editEbookSlug?'Save Changes':'Add E-Book'}</Btn>
        </div>
      </header>
      <div style={{position:'relative',zIndex:1,maxWidth:900,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>

        {/* E-Book Information */}
        <Card title="E-Book Information">
          <div style={{marginBottom:16}}>
            <Label>Title *</Label>
            <FInput value={ebookForm.title} onChange={e=>ef('title',e.target.value)} placeholder="e.g. Sahih Al-Bukhari"/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label hint="Type name and press Enter or comma">Author(s)</Label><MultiTagInput value={ebookForm.author} onChange={val=>ef('author',val)} placeholder="e.g. Imam Al-Bukhari"/></div>
            <div><Label hint="Type name and press Enter or comma">Translator(s)</Label><MultiTagInput value={ebookForm.translator} onChange={val=>ef('translator',val)} placeholder="e.g. Muhsin Khan"/></div>
            <div><Label hint="Optional">Publisher</Label><FInput value={ebookForm.publisher} onChange={e=>ef('publisher',e.target.value)} placeholder="e.g. Darussalam"/></div>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label hint="Optional · unique product code">SKU / Book Code</Label><FInput value={ebookForm.sku} onChange={e=>ef('sku',e.target.value)} placeholder="e.g. EPUB-001"/></div>
            <div><Label>Language *</Label><TaxonomySelect value={ebookForm.language} onChange={e=>ef('language',e.target.value)} options={taxonomy.languages} onAddOption={v=>addTaxonomyOption('languages',v)}/></div>
          </div>
          <div>
            <Label hint="Select one or more categories">Categories *</Label>
            <TaxonomyMultiSelect
              selected={ebookForm.categories || (ebookForm.category ? [ebookForm.category] : [])}
              onChange={cats => {
                setEbookForm(p => ({ ...p, categories: cats, category: cats[0] || '' }));
              }}
              options={taxonomy.categories}
              onAddOption={v => addTaxonomyOption('categories', v)}
            />
          </div>
        </Card>

        {editEbookSlug && (
          <Card title="URL Slug">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              This is the e-book's web address: yoursite.com/ebook/<b>{editEbookSlug}</b>. Changing it updates every link on the site automatically — but any old link already shared will stop working.
            </p>
            <div style={{display:'flex',gap:8}}>
              <div style={{flex:1}}><FInput value={ebookSlugInput} onChange={e=>setEbookSlugInput(e.target.value.toLowerCase())} placeholder="ebook-slug"/></div>
              <Btn onClick={renameEbookSlug} disabled={ebookSlugSaving || !ebookSlugInput.trim() || ebookSlugInput===editEbookSlug}>{ebookSlugSaving?'Saving…':'Change URL'}</Btn>
            </div>
          </Card>
        )}

        <Card title="Pricing & Availability">
          <div style={{marginBottom:18,padding:'14px 18px',background:ebookForm.comingSoon?'rgba(184,150,90,0.09)':'rgba(27,67,50,0.03)',borderRadius:12,border:`1.5px solid ${ebookForm.comingSoon?'rgba(184,150,90,0.35)':'rgba(27,67,50,0.1)'}`,display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
            <div style={{maxWidth:520}}>
              <div style={{fontSize:13,fontWeight:600,color:ebookForm.comingSoon?'#b8965a':'#1b4332',display:'flex',alignItems:'center',gap:8}}>
                <span>✦</span> Coming Soon E-Book
              </div>
              <div style={{fontSize:12,color:'#6b6460',marginTop:3,lineHeight:1.5}}>
                Mark this as an upcoming release. <b>No price or stock required.</b> It will display with a "Coming Soon" badge.
              </div>
            </div>
            <label onClick={()=>ef('comingSoon',!ebookForm.comingSoon)} style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer',userSelect:'none'}}>
              <div style={{width:46,height:26,borderRadius:13,background:ebookForm.comingSoon?'#b8965a':'rgba(27,67,50,0.18)',position:'relative',transition:'background .25s',flexShrink:0}}>
                <div style={{position:'absolute',top:3,left:ebookForm.comingSoon?23:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
              </div>
              <span style={{fontSize:12,fontWeight:600,color:ebookForm.comingSoon?'#b8965a':'#6b6460'}}>{ebookForm.comingSoon?'Coming Soon ON':'Coming Soon OFF'}</span>
            </label>
          </div>

          {!ebookForm.comingSoon ? (
            <>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16,marginBottom:16}}>
                <div><Label hint="Optional · original / MRP">Actual Price (₹)</Label><FInput type="number" value={ebookForm.mrp} onChange={e=>ef('mrp',e.target.value)} placeholder="350" prefix="₹"/></div>
                <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between'}}><Label>Sale Price (₹) *</Label><FInput type="number" value={ebookForm.price} onChange={e=>ef('price',e.target.value)} placeholder="299" prefix="₹"/></div>
                <div><Label hint="Optional">Offer Type</Label>
                  <TaxonomySelect value={ebookForm.offerType} onChange={e=>ef('offerType',e.target.value)} options={taxonomy.offerTypes} placeholder="None" onAddOption={v=>addTaxonomyOption('offerTypes',v)}/>
                </div>
              </div>
              {(ebookForm.mrp || ebookForm.price) && (
                <div style={{padding:'14px 16px',background:'rgba(27,67,50,0.04)',borderRadius:10,display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}}>
                  <span style={{fontSize:12,color:'#6b6460'}}>Preview:</span>
                  {ebookForm.mrp && ebookForm.price && ebookForm.mrp > ebookForm.price && <span style={{fontSize:14,color:'#a09890',textDecoration:'line-through'}}>₹{Number(ebookForm.mrp).toLocaleString('en-IN')}</span>}
                  {ebookForm.price && <span style={{fontSize:18,fontWeight:600,color:'#1b4332',fontFamily:"'Cormorant Garamond',serif"}}>₹{Number(ebookForm.price||ebookForm.mrp).toLocaleString('en-IN')}</span>}
                  {ebookForm.mrp && ebookForm.price && ebookForm.mrp > ebookForm.price && <span style={{fontSize:12,color:'#2d6a4f',background:'rgba(45,106,79,0.1)',padding:'3px 10px',borderRadius:10}}>{Math.round((1-ebookForm.price/ebookForm.mrp)*100)}% off</span>}
                  {ebookForm.offerType && <OfferBadge type={ebookForm.offerType}/>}
                </div>
              )}
            </>
          ) : (
            <div style={{padding:'14px 16px',background:'rgba(184,150,90,0.06)',borderRadius:10,border:'1px dashed rgba(184,150,90,0.3)',fontSize:12,color:'#6b6460',display:'flex',alignItems:'center',gap:10}}>
              <span style={{color:'#b8965a',fontSize:16}}>✦</span>
              <span>This e-book will not display any price or add-to-cart button. Visitors will see "Coming Soon".</span>
            </div>
          )}
        </Card>

        <Card title="E-Book Details">
          <div style={{marginBottom:16}}>
            <Label hint="Optional · separate paragraphs with a blank line · **bold** and *italic* supported">Short Description</Label>
            <textarea value={ebookForm.description} onChange={e=>ef('description',e.target.value)} placeholder="2–3 lines about what this e-book covers…" rows={3}
              style={{width:'100%',padding:'12px 14px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:10,color:'#1a1712',fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none',resize:'vertical',lineHeight:1.65,transition:'border-color .2s'}}
              onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}/>
            {ebookForm.description && ebookForm.description.trim() ? (
              <div style={{marginTop:10,padding:'12px 14px',background:'rgba(27,67,50,0.03)',borderRadius:10,border:'1px solid rgba(27,67,50,0.1)'}}>
                <div style={{fontSize:10,letterSpacing:'1.5px',textTransform:'uppercase',color:'#b8965a',fontWeight:600,marginBottom:6,display:'flex',alignItems:'center',gap:6}}>
                  <span>✦</span> Formatted Preview
                </div>
                {renderDescription(ebookForm.description, { fontSize: 14.5, lineHeight: 1.6 })}
              </div>
            ) : null}
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
            <div><Label>Binding *</Label><FSelect value={ebookForm.binding} onChange={e=>ef('binding',e.target.value)} options={BINDINGS} placeholder="— Select —"/></div>
            <div><Label hint="Optional">Pages</Label><FInput type="number" value={ebookForm.pages} onChange={e=>ef('pages',e.target.value)} placeholder="480"/></div>
          </div>
        </Card>

        <Card title="Cover Image">
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['url','upload'].map(m=>(
              <button key={m} onClick={()=>setEbookImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${ebookImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:ebookImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:ebookImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='url'?'Paste URL':'Upload Image'}
              </button>
            ))}
          </div>
          {ebookImgMode==='url'
            ? <FInput value={ebookForm.coverUrl.startsWith('data:')?'':ebookForm.coverUrl} onChange={e=>{ef('coverUrl',e.target.value); ef('coverThumb','');}} placeholder="https://… (image URL)"/>
            : (
              <div onClick={()=>ebookFileRef.current?.click()} style={{border:`2px dashed rgba(27,67,50,0.15)`,borderRadius:12,padding:ebookForm.coverUrl?0:32,textAlign:'center',cursor:'pointer',overflow:'hidden',background:'#faf9f5'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.15)'}>
                {ebookForm.coverUrl?<img src={ebookForm.coverUrl} alt="Preview" style={{width:'100%',maxHeight:240,objectFit:'contain',borderRadius:10}} loading="lazy"/>:<><div style={{fontSize:13,color:'#6b6460',marginBottom:6}}>Click to upload cover image</div><div style={{fontSize:11,color:'#a09890'}}>JPG or PNG</div></>}
                <input ref={ebookFileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleEbookImg}/>
              </div>
            )
          }
          {ebookForm.coverUrl && <button onClick={()=>{ef('coverUrl',''); ef('coverThumb','');}} style={{marginTop:8,fontSize:11,color:'#a09890',background:'none',border:'none',cursor:'pointer',padding:0}}>✕ Remove image</button>}
        </Card>

        <Card title={`Additional Images (${(ebookForm.gallery || []).length})`}>
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 16px',lineHeight:1.6}}>
            Upload multiple photos. These will show as clickable preview thumbnails on the product page.
          </p>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['upload','url'].map(m=>(
              <button key={m} onClick={()=>setEbookGalleryImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${ebookGalleryImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:ebookGalleryImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:ebookGalleryImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='upload'?'Upload Photos (Multiple)':'Paste Image URL'}
              </button>
            ))}
          </div>

          {ebookGalleryImgMode==='upload' ? (
            <div onClick={()=>ebookGalleryFileRef.current?.click()} style={{border:'2px dashed rgba(27,67,50,0.18)',borderRadius:12,padding:'28px 20px',textAlign:'center',cursor:'pointer',background:'#faf9f5',transition:'border-color .2s'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.18)'}>
              <div style={{fontSize:24,color:'#1b4332',marginBottom:6}}>📸</div>
              <div style={{fontSize:13,fontWeight:500,color:'#1b4332',marginBottom:4}}>Click to upload multiple images</div>
              <div style={{fontSize:11,color:'#a09890'}}>Select 1 or more images (JPG or PNG)</div>
              <input ref={ebookGalleryFileRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={handleEbookGalleryFiles}/>
            </div>
          ) : (
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <div style={{flex:1}}>
                <FInput value={ebookGalleryInput} onChange={e=>setEbookGalleryInput(e.target.value)} placeholder="https://… (additional image URL)"/>
              </div>
              <button onClick={()=>{addEbookGalleryUrl(ebookGalleryInput);setEbookGalleryInput('');}} style={{padding:'0 20px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>+ Add</button>
            </div>
          )}

          {ebookForm.gallery?.length > 0 && (
            <div style={{marginTop:20}}>
              <Label hint="Drag or use arrows to adjust order.">Uploaded Photos ({ebookForm.gallery.length})</Label>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))',gap:12,marginTop:8}}>
                {ebookForm.gallery.map((url,idx) => (
                  <div key={idx} style={{position:'relative',borderRadius:10,overflow:'hidden',border:'1.5px solid rgba(27,67,50,0.15)',background:'#f3f1ea',aspectRatio:'3/4',boxShadow:'0 2px 8px rgba(0,0,0,0.06)'}}>
                    <img src={url} alt={`Photo ${idx+1}`} style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>
                    <span style={{position:'absolute',top:4,left:4,background:'rgba(27,67,50,0.85)',color:'#fff',fontSize:10,fontWeight:600,padding:'2px 6px',borderRadius:6}}>#{idx+1}</span>
                    <button onClick={()=>removeEbookGalleryUrl(idx)} title="Delete photo" style={{position:'absolute',top:4,right:4,width:22,height:22,borderRadius:'50%',border:'none',background:'rgba(180,40,40,0.85)',color:'#fff',fontSize:11,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
                    <div style={{position:'absolute',bottom:4,right:4,display:'flex',gap:4}}>
                      <button onClick={()=>moveEbookGalleryUrl(idx,idx-1)} disabled={idx===0} title="Move left" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===0?'#888':'#fff',fontSize:10,cursor:idx===0?'default':'pointer'}}>◀</button>
                      <button onClick={()=>moveEbookGalleryUrl(idx,idx+1)} disabled={idx===ebookForm.gallery.length-1} title="Move right" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===ebookForm.gallery.length-1?'#888':'#fff',fontSize:10,cursor:idx===ebookForm.gallery.length-1?'default':'pointer'}}>▶</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card title="Tags & Visibility">
          <div style={{marginBottom:20}}>
            <Label>Tags</Label>
            <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:4}}>
              {TAGS.map(t=>(
                <label key={t} onClick={()=>toggleEbookTag(t)} style={{padding:'7px 16px',borderRadius:20,border:`1.5px solid ${ebookForm.tags.includes(t)?'#1b4332':'rgba(27,67,50,0.15)'}`,background:ebookForm.tags.includes(t)?'rgba(27,67,50,0.07)':'transparent',color:ebookForm.tags.includes(t)?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',userSelect:'none'}}>
                  {t}
                </label>
              ))}
            </div>
          </div>
          <div style={{paddingTop:16,borderTop:'1px solid rgba(27,67,50,0.07)'}}>
            <Label hint="Hidden e-books stay in your catalog but won't appear in the storefront's collection or search.">Storefront Visibility</Label>
            <label onClick={()=>ef('visible',!ebookForm.visible)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content',marginTop:6}}>
              <div style={{width:44,height:26,borderRadius:13,background:ebookForm.visible?'#1b4332':'rgba(27,67,50,0.15)',position:'relative',transition:'background .25s',flexShrink:0}}>
                <div style={{position:'absolute',top:3,left:ebookForm.visible?20:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
              </div>
              <span style={{fontSize:14,color:ebookForm.visible?'#1b4332':'#6b6460'}}>{ebookForm.visible?'Visible (shown on site)':'Hidden (unlisted)'}</span>
            </label>
          </div>
        </Card>

        <div style={{display:'flex',gap:10,paddingTop:8}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveEbook} disabled={loading}>{loading?'Saving…':editEbookSlug?'Save Changes':'Add E-Book'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );


  /* ── BUNDLE EDITOR ── */
  if (view==='bundleEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',backdropFilter:'blur(12px)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Image src="/logo.png" alt="Logo" width={36} height={36} style={{height:36,width:'auto'}}/>
          <div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editBundleId?'Edit Combo':'Create Combo'}</div>
            <div style={{fontSize:10,color:'#b8965a',letterSpacing:'1.5px',textTransform:'uppercase'}}>Admin · Combos</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveBundle} disabled={loading}>{loading?'Saving…':editBundleId?'Save Changes':'Create Combo'}</Btn>
        </div>
      </header>

      <div style={{position:'relative',zIndex:1,maxWidth:900,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>

        {/* Combo Info */}
        <Card title="Combo Information">
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:16}}>
            <div><Label>Combo Name *</Label><FInput value={bundleForm.name} onChange={e=>bf('name',e.target.value)} placeholder="e.g. Beginner Islamic Library"/></div>
            <div><Label hint="Unique code">Combo SKU</Label><FInput value={bundleForm.sku} onChange={e=>bf('sku',e.target.value)} placeholder="e.g. COM-001"/></div>
          </div>
          {!editBundleId && (
            <div style={{marginBottom:16}}>
              <Label hint="Optional custom URL slug, e.g. beginner-islamic-library">URL Slug</Label>
              <FInput value={bundleForm.slug || ''} onChange={e=>bf('slug',e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} placeholder="e.g. beginner-islamic-library"/>
            </div>
          )}
          <Label>Description</Label>
          <textarea value={bundleForm.description} onChange={e=>bf('description',e.target.value)} placeholder="What makes this combo special?" rows={2}
            style={{width:'100%',padding:'12px 14px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:10,color:'#1a1712',fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none',resize:'vertical',lineHeight:1.65,transition:'border-color .2s'}}
            onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}/>
          {bundleForm.description && bundleForm.description.trim() ? (
            <div style={{marginTop:10,padding:'12px 14px',background:'rgba(27,67,50,0.03)',borderRadius:10,border:'1px solid rgba(27,67,50,0.1)'}}>
              <div style={{fontSize:10,letterSpacing:'1.5px',textTransform:'uppercase',color:'#b8965a',fontWeight:600,marginBottom:6,display:'flex',alignItems:'center',gap:6}}>
                <span>✦</span> Formatted Preview
              </div>
              {renderDescription(bundleForm.description, { fontSize: 14.5, lineHeight: 1.6 })}
            </div>
          ) : null}
        </Card>

        {/* Select Books */}
        <Card title={`Select Books (${bundleForm.bookSlugs.length} selected)`}>
          <p style={{fontSize:12,color:'#6b6460',marginBottom:16,fontWeight:300}}>Select 2 or more books to include in this combo. Total MRP will be auto-calculated.</p>
          {books.length === 0 ? (
            <div style={{textAlign:'center',padding:'24px 0',color:'#a09890',fontSize:13}}>No books found. Add books first.</div>
          ) : (() => {
            const q = bundleBookSearch.trim().toLowerCase();
            const filtered = q
              ? books.filter(b => b.title?.toLowerCase().includes(q) || b.author?.toLowerCase().includes(q) || getBookCategories(b).some(c => c.toLowerCase().includes(q)))
              : books;
            const PAGE_SIZE = 20;
            const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
            const page = Math.min(bundleBookPage, totalPages);
            const paged = filtered.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
            return (
              <>
                <div style={{marginBottom:12}}>
                  <FInput value={bundleBookSearch} onChange={e=>{setBundleBookSearch(e.target.value); setBundleBookPage(1);}} placeholder="Search by title, author, or category…"/>
                </div>
                {filtered.length === 0 ? (
                  <div style={{textAlign:'center',padding:'24px 0',color:'#a09890',fontSize:13}}>No books match "{bundleBookSearch}".</div>
                ) : (
                  <div style={{display:'flex',flexDirection:'column',gap:8,maxHeight:400,overflowY:'auto',paddingRight:4}}>
                    {paged.map(b => {
                      const sel = bundleForm.bookSlugs.includes(b.slug);
                      return (
                        <div key={b.slug} onClick={()=>toggleBookInBundle(b.slug)}
                          style={{display:'flex',alignItems:'center',gap:14,padding:'12px 16px',borderRadius:10,border:`1.5px solid ${sel?'#1b4332':'rgba(27,67,50,0.1)'}`,background:sel?'rgba(27,67,50,0.05)':'#fff',cursor:'pointer',transition:'all .15s'}}>
                          <span style={{width:20,height:20,borderRadius:5,border:`1.5px solid ${sel?'#1b4332':'rgba(27,67,50,0.22)'}`,background:sel?'#1b4332':'transparent',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',transition:'all .15s'}}>
                            {sel && <svg width="9" height="9" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                          </span>
                          {b.coverUrl && <img src={b.coverUrl} alt="" style={{width:36,height:48,objectFit:'cover',borderRadius:5,flexShrink:0}} loading="lazy"/>}
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontSize:14,color:'#1a1712',fontWeight:400,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.title}</div>
                            <div style={{fontSize:11,color:'#a09890'}}>{b.author} · {b.category}</div>
                          </div>
                          <div style={{textAlign:'right',flexShrink:0}}>
                            {b.mrp && <div style={{fontSize:11,color:'#a09890',textDecoration:'line-through'}}>₹{Number(b.mrp).toLocaleString('en-IN')}</div>}
                            {(b.price||b.mrp) && <div style={{fontSize:14,color:'#1b4332',fontWeight:500}}>₹{Number(b.price||b.mrp).toLocaleString('en-IN')}</div>}
                            {!b.price && !b.mrp && <div style={{fontSize:12,color:'#a09890'}}>No price set</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {totalPages > 1 && (
                  <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:14,marginTop:14}}>
                    <button onClick={()=>setBundleBookPage(p=>Math.max(1,p-1))} disabled={page===1}
                      style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:page===1?'#c8c2ba':'#1b4332',fontSize:12,cursor:page===1?'default':'pointer'}}>← Prev</button>
                    <span style={{fontSize:12,color:'#6b6460'}}>Page {page} of {totalPages} · {filtered.length} books</span>
                    <button onClick={()=>setBundleBookPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
                      style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:page===totalPages?'#c8c2ba':'#1b4332',fontSize:12,cursor:page===totalPages?'default':'pointer'}}>Next →</button>
                  </div>
                )}
              </>
            );
          })()}
        </Card>

        {/* Combo Pricing */}
        <Card title="Combo Pricing">
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr',gap:16,marginBottom:16}}>
            <div>
              <Label hint="Sum of individual book prices">Total MRP (₹)</Label>
              <FInput type="number" value={bundleForm.totalMrp} onChange={e=>bf('totalMrp',e.target.value)} placeholder="300" prefix="₹"/>
            </div>
            <div>
              <Label hint="Special combo deal price">Combo Price (₹) *</Label>
              <FInput type="number" value={bundleForm.bundlePrice} onChange={e=>bf('bundlePrice',e.target.value)} placeholder="250" prefix="₹"/>
            </div>
            <div><Label hint="Optional">Offer Type</Label>
              <TaxonomySelect value={bundleForm.offerType} onChange={e=>bf('offerType',e.target.value)} options={taxonomy.offerTypes} placeholder="None" onAddOption={v=>addTaxonomyOption('offerTypes',v)}/>
            </div>
            <div><Label>Stock Count</Label><FInput type="number" value={bundleForm.stockCount} onChange={e=>bf('stockCount',e.target.value)} placeholder="20"/></div>
          </div>
          {(bundleForm.totalMrp || bundleForm.bundlePrice) && (
            <div style={{padding:'14px 16px',background:'rgba(27,67,50,0.04)',borderRadius:10,display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}}>
              <span style={{fontSize:12,color:'#6b6460'}}>Combo Preview:</span>
              {bundleForm.totalMrp && <span style={{fontSize:14,color:'#a09890',textDecoration:'line-through'}}>₹{Number(bundleForm.totalMrp).toLocaleString('en-IN')} individually</span>}
              {bundleForm.bundlePrice && <span style={{fontSize:18,fontWeight:600,color:'#1b4332',fontFamily:"'Cormorant Garamond',serif"}}>₹{Number(bundleForm.bundlePrice).toLocaleString('en-IN')} combo</span>}
              {bundleForm.totalMrp && bundleForm.bundlePrice && <span style={{fontSize:12,color:'#2d6a4f',background:'rgba(45,106,79,0.1)',padding:'3px 10px',borderRadius:10}}>Save ₹{(bundleForm.totalMrp - bundleForm.bundlePrice).toLocaleString('en-IN')}</span>}
              <OfferBadge type={bundleForm.offerType}/>
            </div>
          )}
          <div style={{marginTop:16}}>
            <label onClick={()=>bf('active',!bundleForm.active)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content'}}>
              <div style={{width:44,height:26,borderRadius:13,background:bundleForm.active?'#1b4332':'rgba(27,67,50,0.15)',position:'relative',transition:'background .25s',flexShrink:0}}>
                <div style={{position:'absolute',top:3,left:bundleForm.active?20:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
              </div>
              <span style={{fontSize:14,color:bundleForm.active?'#1b4332':'#6b6460'}}>{bundleForm.active?'Active (visible on site)':'Hidden (draft)'}</span>
            </label>
          </div>
        </Card>

        {editBundleId && (
          <Card title="URL Slug">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              This is the combo's web address: yoursite.com/combo/<b>{editBundleSlug}</b>. Changing it updates the link — any old link already shared will stop working.
            </p>
            <div style={{display:'flex',gap:8}}>
              <div style={{flex:1}}><FInput value={bundleSlugInput} onChange={e=>setBundleSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} placeholder="combo-url-slug"/></div>
              <Btn onClick={renameBundleSlug} disabled={bundleSlugSaving || !bundleSlugInput.trim() || bundleSlugInput===editBundleSlug}>{bundleSlugSaving?'Saving…':'Change URL'}</Btn>
            </div>
          </Card>
        )}

        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveBundle} disabled={loading}>{loading?'Saving…':editBundleId?'Save Changes':'Create Combo'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );

  /* ── SLIDE EDITOR ── */
  if (view==='slideEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',backdropFilter:'blur(12px)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Image src="/logo.png" alt="Logo" width={36} height={36} style={{height:36,width:'auto'}}/>
          <div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editSlideId?'Edit Slide':'Add Slide'}</div>
            <div style={{fontSize:10,color:'#b8965a',letterSpacing:'1.5px',textTransform:'uppercase'}}>Admin · Homepage Slider</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveSlide} disabled={loading}>{loading?'Saving…':editSlideId?'Save Changes':'Add Slide'}</Btn>
        </div>
      </header>

      <div style={{position:'relative',zIndex:1,maxWidth:900,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>

        <Card title="Slide Type">
          <div style={{display:'flex',gap:8}}>
            {[{id:'book',label:'Feature a Book'},{id:'custom',label:'Custom Slide'}].map(m=>(
              <button key={m.id} onClick={()=>sf('mode',m.id)} style={{padding:'9px 20px',borderRadius:20,border:`1.5px solid ${slideForm.mode===m.id?'#1b4332':'rgba(27,67,50,0.15)'}`,background:slideForm.mode===m.id?'rgba(27,67,50,0.07)':'transparent',color:slideForm.mode===m.id?'#1b4332':'#6b6460',fontSize:13,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m.label}
              </button>
            ))}
          </div>
          <p style={{fontSize:12,color:'#a09890',marginTop:12,marginBottom:0}}>
            {slideForm.mode==='book'
              ? "Pick a book below — its cover, title and description feed the slide automatically. You can still override any of it."
              : 'Build a standalone promotional slide with your own image, text and link.'}
          </p>
        </Card>

        {slideForm.mode==='book' && (
          <Card title="Select Book">
            {books.length === 0 ? (
              <div style={{textAlign:'center',padding:'24px 0',color:'#a09890',fontSize:13}}>No books found. Add a book first.</div>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:8,maxHeight:340,overflowY:'auto',paddingRight:4}}>
                {books.map(b => {
                  const sel = slideForm.bookSlug === b.slug;
                  return (
                    <div key={b.slug} onClick={()=>sf('bookSlug',b.slug)}
                      style={{display:'flex',alignItems:'center',gap:14,padding:'12px 16px',borderRadius:10,border:`1.5px solid ${sel?'#1b4332':'rgba(27,67,50,0.1)'}`,background:sel?'rgba(27,67,50,0.05)':'#fff',cursor:'pointer',transition:'all .15s'}}>
                      <span style={{width:18,height:18,borderRadius:'50%',border:`1.5px solid ${sel?'#1b4332':'rgba(27,67,50,0.22)'}`,background:sel?'#1b4332':'transparent',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {sel && <span style={{width:7,height:7,borderRadius:'50%',background:'#fff'}}/>}
                      </span>
                      {b.coverUrl && <img src={b.coverUrl} alt="" style={{width:36,height:48,objectFit:'cover',borderRadius:5,flexShrink:0}} loading="lazy"/>}
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:14,color:'#1a1712',fontWeight:400,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.title}</div>
                        <div style={{fontSize:11,color:'#a09890'}}>{b.author} · {b.category}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {slideForm.mode==='custom' && (
          <Card title="Slide Image">
            <div style={{display:'flex',gap:8,marginBottom:14}}>
              {['url','upload'].map(m=>(
                <button key={m} onClick={()=>setSlideImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${slideImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:slideImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:slideImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                  {m==='url'?'Paste URL':'Upload Image'}
                </button>
              ))}
            </div>
            {slideImgMode==='url'
              ? <FInput value={slideForm.imageUrl.startsWith('data:')?'':slideForm.imageUrl} onChange={e=>sf('imageUrl',e.target.value)} placeholder="https://… (image URL)"/>
              : (
                <div onClick={()=>document.getElementById('slide-img-input')?.click()} style={{border:'2px dashed rgba(27,67,50,0.15)',borderRadius:12,padding:slideForm.imageUrl?0:32,textAlign:'center',cursor:'pointer',overflow:'hidden',background:'#faf9f5'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.15)'}>
                  {slideForm.imageUrl?<img src={slideForm.imageUrl} alt="Preview" style={{width:'100%',maxHeight:240,objectFit:'contain',borderRadius:10}} loading="lazy"/>:<><div style={{fontSize:13,color:'#6b6460',marginBottom:6}}>Click to upload an image</div><div style={{fontSize:11,color:'#a09890'}}>JPG or PNG</div></>}
                  <input id="slide-img-input" type="file" accept="image/*" style={{display:'none'}} onChange={handleSlideImg}/>
                </div>
              )
            }
            {slideForm.imageUrl && <button onClick={()=>sf('imageUrl','')} style={{marginTop:8,fontSize:11,color:'#a09890',background:'none',border:'none',cursor:'pointer',padding:0}}>✕ Remove image</button>}
          </Card>
        )}

        <Card title={slideForm.mode==='book' ? 'Text Overrides (optional)' : 'Slide Text'}>
          <div style={{marginBottom:16}}>
            <Label hint="Small label above the title, e.g. ISLAMIC BOOKS">Eyebrow</Label>
            <FInput value={slideForm.eyebrow} onChange={e=>sf('eyebrow',e.target.value)} placeholder="e.g. Islamic Books"/>
          </div>
          <div style={{marginBottom:16}}>
            <Label hint={slideForm.mode==='book' ? 'Optional — defaults to the book title' : undefined}>Title{slideForm.mode==='custom' && ' *'}</Label>
            <FInput value={slideForm.title} onChange={e=>sf('title',e.target.value)} placeholder="e.g. Where Is Allah?"/>
          </div>
          <div style={{marginBottom:16}}>
            <Label hint={slideForm.mode==='book' ? 'Optional — defaults to the book description' : 'Optional'}>Subtitle</Label>
            <textarea value={slideForm.subtitle} onChange={e=>sf('subtitle',e.target.value)} placeholder="A short line under the title…" rows={2}
              style={{width:'100%',padding:'12px 14px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:10,color:'#1a1712',fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none',resize:'vertical',lineHeight:1.65,transition:'border-color .2s'}}
              onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
            <div><Label hint="Optional — defaults to 'Shop Now'">Button Text</Label><FInput value={slideForm.ctaLabel} onChange={e=>sf('ctaLabel',e.target.value)} placeholder="Shop Now"/></div>
            <div><Label hint={slideForm.mode==='book' ? "Optional — defaults to this book's page" : undefined}>Button Link{slideForm.mode==='custom' && ' *'}</Label><FInput value={slideForm.ctaUrl} onChange={e=>sf('ctaUrl',e.target.value)} placeholder="/books?category=Aqeedah"/></div>
          </div>
        </Card>

        <Card title="Visibility">
          <label onClick={()=>sf('active',!slideForm.active)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content'}}>
            <div style={{width:44,height:26,borderRadius:13,background:slideForm.active?'#1b4332':'rgba(27,67,50,0.15)',position:'relative',transition:'background .25s',flexShrink:0}}>
              <div style={{position:'absolute',top:3,left:slideForm.active?20:3,width:20,height:20,borderRadius:'50%',background:'#fff',transition:'left .25s',boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}/>
            </div>
            <span style={{fontSize:14,color:slideForm.active?'#1b4332':'#6b6460'}}>{slideForm.active?'Live (shown on homepage)':'Hidden (paused)'}</span>
          </label>
        </Card>

        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveSlide} disabled={loading}>{loading?'Saving…':editSlideId?'Save Changes':'Add Slide'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );

  /* ── ACCESSORY EDITOR ── */
  if (view==='accEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editAccId?'Edit Accessory':'Add Accessory'}</div>
        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveAcc} disabled={loading}>{loading?'Saving…':'Save'}</Btn>
        </div>
      </header>
      <div style={{position:'relative',zIndex:1,maxWidth:700,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>
        <Card title="Details">
          <div style={{marginBottom:16}}><Label>Name *</Label><FInput value={accForm.name} onChange={e=>af('name',e.target.value)} placeholder="e.g. Wooden Tasbih Watch"/></div>
          <div style={{marginBottom:16}}><Label hint="Optional">Description</Label><FInput value={accForm.description} onChange={e=>af('description',e.target.value)}/></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16}}>
            <div><Label hint="Optional · original">MRP (₹)</Label><FInput type="number" value={accForm.mrp} onChange={e=>af('mrp',e.target.value)}/></div>
            <div><Label>Price (₹) *</Label><FInput type="number" value={accForm.price} onChange={e=>af('price',e.target.value)}/></div>
            <div><Label>Stock Count *</Label><FInput type="number" value={accForm.stockCount} onChange={e=>af('stockCount',e.target.value)}/></div>
          </div>
        </Card>
        <Card title="Image">
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['url','upload'].map(m=>(
              <button key={m} onClick={()=>setAccImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${accImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:accImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:accImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer'}}>{m==='url'?'Paste URL':'Upload'}</button>
            ))}
          </div>
          {accImgMode==='url'
            ? <FInput value={accForm.coverUrl.startsWith('data:')?'':accForm.coverUrl} onChange={e=>af('coverUrl',e.target.value)} placeholder="https://…"/>
            : (
              <div onClick={()=>document.getElementById('acc-img-input')?.click()} style={{border:'2px dashed rgba(27,67,50,0.15)',borderRadius:12,padding:accForm.coverUrl?0:32,textAlign:'center',cursor:'pointer',overflow:'hidden'}}>
                {accForm.coverUrl?<img src={accForm.coverUrl} alt="" style={{width:'100%',maxHeight:200,objectFit:'contain'}} loading="lazy"/>:<div style={{fontSize:13,color:'#6b6460'}}>Click to upload</div>}
                <input id="acc-img-input" type="file" accept="image/*" style={{display:'none'}} onChange={handleAccImg}/>
              </div>
            )}
          {accForm.coverUrl && <button onClick={()=>af('coverUrl','')} style={{marginTop:8,fontSize:11,color:'#a09890',background:'none',border:'none',cursor:'pointer',padding:0}}>✕ Remove image</button>}
        </Card>

        {/* Additional Images (Multiple Images) */}
        <Card title={`Additional Images (${(accForm.gallery || []).length})`}>
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 16px',lineHeight:1.6}}>
            Upload multiple photos (different angles, packaging, details). These will show as clickable preview thumbnails on the left-hand side of the main product image.
          </p>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['upload','url'].map(m=>(
              <button key={m} onClick={()=>setAccGalleryImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${accGalleryImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:accGalleryImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:accGalleryImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='upload'?'Upload Photos (Multiple)':'Paste Image URL'}
              </button>
            ))}
          </div>

          {accGalleryImgMode==='upload' ? (
            <div onClick={()=>accGalleryFileRef.current?.click()} style={{border:'2px dashed rgba(27,67,50,0.18)',borderRadius:12,padding:'28px 20px',textAlign:'center',cursor:'pointer',background:'#faf9f5',transition:'border-color .2s'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.18)'}>
              <div style={{fontSize:24,color:'#1b4332',marginBottom:6}}>📸</div>
              <div style={{fontSize:13,fontWeight:500,color:'#1b4332',marginBottom:4}}>Click to upload multiple images</div>
              <div style={{fontSize:11,color:'#a09890'}}>Select 1 or more images (JPG or PNG)</div>
              <input ref={accGalleryFileRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={handleAccGalleryFiles}/>
            </div>
          ) : (
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <div style={{flex:1}}>
                <FInput value={accGalleryInput} onChange={e=>setAccGalleryInput(e.target.value)} placeholder="https://… (additional image URL)"/>
              </div>
              <button onClick={()=>{addAccGalleryUrl(accGalleryInput);setAccGalleryInput('');}} style={{padding:'0 20px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>+ Add</button>
            </div>
          )}

          {accForm.gallery?.length > 0 && (
            <div style={{marginTop:20}}>
              <Label hint="Drag or use arrows to adjust order. The first image displays directly beside the cover.">Uploaded Photos ({accForm.gallery.length})</Label>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))',gap:12,marginTop:8}}>
                {accForm.gallery.map((url,idx) => (
                  <div key={idx} style={{position:'relative',borderRadius:10,overflow:'hidden',border:'1.5px solid rgba(27,67,50,0.15)',background:'#f3f1ea',aspectRatio:'1/1',boxShadow:'0 2px 8px rgba(0,0,0,0.06)'}}>
                    <img src={url} alt={`Photo ${idx+1}`} style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>
                    <span style={{position:'absolute',top:4,left:4,background:'rgba(27,67,50,0.85)',color:'#fff',fontSize:10,fontWeight:600,padding:'2px 6px',borderRadius:6}}>#{idx+1}</span>
                    <button onClick={()=>removeAccGalleryUrl(idx)} title="Delete photo" style={{position:'absolute',top:4,right:4,width:22,height:22,borderRadius:'50%',border:'none',background:'rgba(180,40,40,0.85)',color:'#fff',fontSize:11,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
                    <div style={{position:'absolute',bottom:4,right:4,display:'flex',gap:4}}>
                      <button onClick={()=>moveAccGalleryUrl(idx,idx-1)} disabled={idx===0} title="Move left" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===0?'#888':'#fff',fontSize:10,cursor:idx===0?'default':'pointer'}}>◀</button>
                      <button onClick={()=>moveAccGalleryUrl(idx,idx+1)} disabled={idx===accForm.gallery.length-1} title="Move right" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===accForm.gallery.length-1?'#888':'#fff',fontSize:10,cursor:idx===accForm.gallery.length-1?'default':'pointer'}}>▶</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card title="Colors (optional)">
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px'}}>Add color options like on Amazon — each with its own stock count. Leave empty for a single-color product.</p>
          {accForm.variants.map(v => (
            <div key={v.id} style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
              <input type="color" value={v.color} onChange={e=>updVariant(v.id,'color',e.target.value)} style={{width:36,height:36,padding:0,border:'1.5px solid rgba(27,67,50,0.15)',borderRadius:8,cursor:'pointer',flexShrink:0}}/>
              <div style={{flex:1}}><FInput value={v.label} onChange={e=>updVariant(v.id,'label',e.target.value)} placeholder="e.g. Black"/></div>
              <div style={{width:90}}><FInput type="number" min="0" value={v.stockCount} onChange={e=>updVariant(v.id,'stockCount',e.target.value)} placeholder="Stock"/></div>
              <button onClick={()=>rmVariant(v.id)} style={{width:36,height:36,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer',flexShrink:0}}>✕</button>
            </div>
          ))}
          <button onClick={addVariant} style={{marginTop:4,padding:'8px 16px',borderRadius:20,border:'1.5px dashed rgba(27,67,50,0.25)',background:'transparent',color:'#1b4332',fontSize:12,cursor:'pointer'}}>+ Add Color</button>
        </Card>
        <Card title="Visibility">
          <label onClick={()=>af('visible',!accForm.visible)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content'}}>
            <div style={{width:44,height:26,borderRadius:13,background:accForm.visible?'#1b4332':'rgba(27,67,50,0.15)',position:'relative'}}>
              <div style={{position:'absolute',top:3,left:accForm.visible?20:3,width:20,height:20,borderRadius:'50%',background:'#fff'}}/>
            </div>
            <span style={{fontSize:14,color:accForm.visible?'#1b4332':'#6b6460'}}>{accForm.visible?'Visible (shown on site)':'Hidden'}</span>
          </label>
        </Card>

        {editAccId && (
          <Card title="URL Slug">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              This is the accessory's web address: yoursite.com/accessory/<b>{editAccSlug}</b>. Changing it updates the link — any old link already shared (e.g. on Instagram) will stop working.
            </p>
            <div style={{display:'flex',gap:8}}>
              <div style={{flex:1}}><FInput value={accSlugInput} onChange={e=>setAccSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} placeholder="accessory-url-slug"/></div>
              <Btn onClick={renameAccSlug} disabled={accSlugSaving || !accSlugInput.trim() || accSlugInput===editAccSlug}>{accSlugSaving?'Saving…':'Change URL'}</Btn>
            </div>
          </Card>
        )}
        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveAcc} disabled={loading}>{loading?'Saving…':'Save'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );

  if (view==='clothEditor') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{editClothId?'Edit Clothing Item':'Add Clothing Item'}</div>
        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>← Dashboard</Btn>
          <Btn onClick={saveCloth} disabled={loading}>{loading?'Saving…':'Save'}</Btn>
        </div>
      </header>
      <div style={{position:'relative',zIndex:1,maxWidth:700,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px',display:'flex',flexDirection:'column',gap:20}}>
        <Card title="Details">
          <div style={{marginBottom:16}}><Label>Name *</Label><FInput value={clothForm.name} onChange={e=>clf('name',e.target.value)} placeholder="e.g. Men's Thobe"/></div>
          <div style={{marginBottom:16}}><Label hint="Optional">Description</Label><FInput value={clothForm.description} onChange={e=>clf('description',e.target.value)}/></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16}}>
            <div><Label hint="Optional · original">MRP (₹)</Label><FInput type="number" value={clothForm.mrp} onChange={e=>clf('mrp',e.target.value)}/></div>
            <div><Label>Price (₹) *</Label><FInput type="number" value={clothForm.price} onChange={e=>clf('price',e.target.value)}/></div>
            <div><Label>Stock Count *</Label><FInput type="number" value={clothForm.stockCount} onChange={e=>clf('stockCount',e.target.value)}/></div>
          </div>
        </Card>
        <Card title="Image">
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['url','upload'].map(m=>(
              <button key={m} onClick={()=>setClothImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${clothImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:clothImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:clothImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer'}}>{m==='url'?'Paste URL':'Upload'}</button>
            ))}
          </div>
          {clothImgMode==='url'
            ? <FInput value={clothForm.coverUrl.startsWith('data:')?'':clothForm.coverUrl} onChange={e=>clf('coverUrl',e.target.value)} placeholder="https://…"/>
            : (
              <div onClick={()=>document.getElementById('cloth-img-input')?.click()} style={{border:'2px dashed rgba(27,67,50,0.15)',borderRadius:12,padding:clothForm.coverUrl?0:32,textAlign:'center',cursor:'pointer',overflow:'hidden'}}>
                {clothForm.coverUrl?<img src={clothForm.coverUrl} alt="" style={{width:'100%',maxHeight:200,objectFit:'contain'}} loading="lazy"/>:<div style={{fontSize:13,color:'#6b6460'}}>Click to upload</div>}
                <input id="cloth-img-input" type="file" accept="image/*" style={{display:'none'}} onChange={handleClothImg}/>
              </div>
            )}
          {clothForm.coverUrl && <button onClick={()=>clf('coverUrl','')} style={{marginTop:8,fontSize:11,color:'#a09890',background:'none',border:'none',cursor:'pointer',padding:0}}>✕ Remove image</button>}
        </Card>

        {/* Additional Images (Multiple Images) */}
        <Card title={`Additional Images (${(clothForm.gallery || []).length})`}>
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 16px',lineHeight:1.6}}>
            Upload multiple photos (different angles, fabrics, close-ups). These will show as clickable preview thumbnails on the left-hand side of the main product image.
          </p>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            {['upload','url'].map(m=>(
              <button key={m} onClick={()=>setClothGalleryImgMode(m)} style={{padding:'7px 18px',borderRadius:20,border:`1.5px solid ${clothGalleryImgMode===m?'#1b4332':'rgba(27,67,50,0.15)'}`,background:clothGalleryImgMode===m?'rgba(27,67,50,0.07)':'transparent',color:clothGalleryImgMode===m?'#1b4332':'#6b6460',fontSize:12,cursor:'pointer',fontFamily:"'DM Sans',sans-serif"}}>
                {m==='upload'?'Upload Photos (Multiple)':'Paste Image URL'}
              </button>
            ))}
          </div>

          {clothGalleryImgMode==='upload' ? (
            <div onClick={()=>clothGalleryFileRef.current?.click()} style={{border:'2px dashed rgba(27,67,50,0.18)',borderRadius:12,padding:'28px 20px',textAlign:'center',cursor:'pointer',background:'#faf9f5',transition:'border-color .2s'}} onMouseEnter={e=>e.currentTarget.style.borderColor='#1b4332'} onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(27,67,50,0.18)'}>
              <div style={{fontSize:24,color:'#1b4332',marginBottom:6}}>📸</div>
              <div style={{fontSize:13,fontWeight:500,color:'#1b4332',marginBottom:4}}>Click to upload multiple images</div>
              <div style={{fontSize:11,color:'#a09890'}}>Select 1 or more images (JPG or PNG)</div>
              <input ref={clothGalleryFileRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={handleClothGalleryFiles}/>
            </div>
          ) : (
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <div style={{flex:1}}>
                <FInput value={clothGalleryInput} onChange={e=>setClothGalleryInput(e.target.value)} placeholder="https://… (additional image URL)"/>
              </div>
              <button onClick={()=>{addClothGalleryUrl(clothGalleryInput);setClothGalleryInput('');}} style={{padding:'0 20px',borderRadius:10,border:'none',background:'#1b4332',color:'#fff',fontSize:12,cursor:'pointer',flexShrink:0}}>+ Add</button>
            </div>
          )}

          {clothForm.gallery?.length > 0 && (
            <div style={{marginTop:20}}>
              <Label hint="Drag or use arrows to adjust order. The first image displays directly beside the cover.">Uploaded Photos ({clothForm.gallery.length})</Label>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))',gap:12,marginTop:8}}>
                {clothForm.gallery.map((url,idx) => (
                  <div key={idx} style={{position:'relative',borderRadius:10,overflow:'hidden',border:'1.5px solid rgba(27,67,50,0.15)',background:'#f3f1ea',aspectRatio:'1/1',boxShadow:'0 2px 8px rgba(0,0,0,0.06)'}}>
                    <img src={url} alt={`Photo ${idx+1}`} style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>
                    <span style={{position:'absolute',top:4,left:4,background:'rgba(27,67,50,0.85)',color:'#fff',fontSize:10,fontWeight:600,padding:'2px 6px',borderRadius:6}}>#{idx+1}</span>
                    <button onClick={()=>removeClothGalleryUrl(idx)} title="Delete photo" style={{position:'absolute',top:4,right:4,width:22,height:22,borderRadius:'50%',border:'none',background:'rgba(180,40,40,0.85)',color:'#fff',fontSize:11,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
                    <div style={{position:'absolute',bottom:4,right:4,display:'flex',gap:4}}>
                      <button onClick={()=>moveClothGalleryUrl(idx,idx-1)} disabled={idx===0} title="Move left" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===0?'#888':'#fff',fontSize:10,cursor:idx===0?'default':'pointer'}}>◀</button>
                      <button onClick={()=>moveClothGalleryUrl(idx,idx+1)} disabled={idx===clothForm.gallery.length-1} title="Move right" style={{width:20,height:20,borderRadius:4,border:'none',background:'rgba(0,0,0,0.65)',color:idx===clothForm.gallery.length-1?'#888':'#fff',fontSize:10,cursor:idx===clothForm.gallery.length-1?'default':'pointer'}}>▶</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card title="Sizes / Colors (optional)">
          <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px'}}>Add size and/or color options, each with its own stock count. Leave a field blank if it doesn't apply (e.g. size-only, no color). Leave the whole section empty for a single-variant product.</p>
          {clothForm.variants.map(v => (
            <div key={v.id} style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
              <input type="color" value={v.color||'#1b4332'} onChange={e=>updClothVariant(v.id,'color',e.target.value)} style={{width:36,height:36,padding:0,border:'1.5px solid rgba(27,67,50,0.15)',borderRadius:8,cursor:'pointer',flexShrink:0}}/>
              <div style={{width:90}}><FInput value={v.size} onChange={e=>updClothVariant(v.id,'size',e.target.value)} placeholder="Size (S/M/L)"/></div>
              <div style={{flex:1}}><FInput value={v.label} onChange={e=>updClothVariant(v.id,'label',e.target.value)} placeholder="Label e.g. Medium - Black"/></div>
              <div style={{width:90}}><FInput type="number" min="0" value={v.stockCount} onChange={e=>updClothVariant(v.id,'stockCount',e.target.value)} placeholder="Stock"/></div>
              <button onClick={()=>rmClothVariant(v.id)} style={{width:36,height:36,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer',flexShrink:0}}>✕</button>
            </div>
          ))}
          <button onClick={addClothVariant} style={{marginTop:4,padding:'8px 16px',borderRadius:20,border:'1.5px dashed rgba(27,67,50,0.25)',background:'transparent',color:'#1b4332',fontSize:12,cursor:'pointer'}}>+ Add Variant</button>
        </Card>
        <Card title="Visibility">
          <label onClick={()=>clf('visible',!clothForm.visible)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',width:'fit-content'}}>
            <div style={{width:44,height:26,borderRadius:13,background:clothForm.visible?'#1b4332':'rgba(27,67,50,0.15)',position:'relative'}}>
              <div style={{position:'absolute',top:3,left:clothForm.visible?20:3,width:20,height:20,borderRadius:'50%',background:'#fff'}}/>
            </div>
            <span style={{fontSize:14,color:clothForm.visible?'#1b4332':'#6b6460'}}>{clothForm.visible?'Visible (shown on site)':'Hidden'}</span>
          </label>
        </Card>

        {editClothId && (
          <Card title="URL Slug">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              This is the item's web address: yoursite.com/clothing/<b>{editClothSlug}</b>. Changing it updates the link — any old link already shared (e.g. on Instagram) will stop working.
            </p>
            <div style={{display:'flex',gap:8}}>
              <div style={{flex:1}}><FInput value={clothSlugInput} onChange={e=>setClothSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,''))} placeholder="clothing-url-slug"/></div>
              <Btn onClick={renameClothSlug} disabled={clothSlugSaving || !clothSlugInput.trim() || clothSlugInput===editClothSlug}>{clothSlugSaving?'Saving…':'Change URL'}</Btn>
            </div>
          </Card>
        )}
        <div style={{display:'flex',gap:10}}>
          <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
          <Btn onClick={saveCloth} disabled={loading}>{loading?'Saving…':'Save'}</Btn>
        </div>
      </div>
      <Toast t={toast}/>
    </div>
  );


  /* ── REORDER VIEW (BOOKS, BUNDLES, ACCESSORIES, CLOTHING) ── */
  if (view==='reorderView') {
    const title = reorderType === 'books' ? 'Reorder Books'
      : reorderType === 'bundles' ? 'Reorder Combos'
      : reorderType === 'accessories' ? 'Reorder Accessories'
      : 'Reorder Clothing';

    const hint = reorderType === 'books'
      ? 'Type a position number to jump an item instantly, or drag rows to reorder. This sets the "Our Order" default sort on the Books page. Coming soon and in-stock books display exactly where you place them.'
      : reorderType === 'bundles'
      ? 'Type a position number to jump an item instantly, or drag rows to set the display order for combo deals on the /combos page.'
      : reorderType === 'accessories'
      ? 'Type a position number to jump an item instantly, or drag rows to set the display order for accessories on the /accessories page.'
      : 'Type a position number to jump an item instantly, or drag rows to set the display order for clothing on the /clothing page.';

    return (
      <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
        <PageBackground subtle/>
        <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{title}</div>
          <div style={{display:'flex',gap:10}}>
            <Btn variant="ghost" onClick={()=>setView('dashboard')}>Cancel</Btn>
            <Btn onClick={saveReorder} disabled={reorderSaving}>{reorderSaving?'Saving…':'Save Order'}</Btn>
          </div>
        </header>
        <div style={{position:'relative',zIndex:1,maxWidth:700,margin:'0 auto',padding:'32px clamp(20px,5vw,48px) 80px'}}>
          <p style={{fontSize:12,color:'#a09890',margin:'0 0 16px',lineHeight:1.6}}>
            {hint}
          </p>
          <div style={{background:'#fff',borderRadius:16,border:'1px solid rgba(27,67,50,0.08)',overflow:'hidden'}}>
            {reorderList.map((item,i)=>{
              const key = item.slug || item.id;
              const name = item.title || item.name;
              const imgUrl = item.coverUrl || (item.bookSlugs?.length ? books.find(bk => bk.slug === item.bookSlugs[0])?.coverUrl : null);
              const isOut = !item.comingSoon && (item.inStock === false || item.stockCount <= 0);

              return (
                <div key={key} draggable
                  onDragStart={()=>setDragIdx(i)}
                  onDragOver={e=>e.preventDefault()}
                  onDrop={()=>dragDrop(i)}
                  style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',borderBottom:i<reorderList.length-1?'1px solid rgba(27,67,50,0.06)':'none',background:dragIdx===i?'rgba(27,67,50,0.04)':'#fff',cursor:'grab'}}>
                  <span style={{color:'#c0b8b0',fontSize:16,flexShrink:0}}>⠿</span>
                  <input
                    type="number"
                    min={1}
                    max={reorderList.length}
                    value={positionInputs[key] !== undefined ? positionInputs[key] : i + 1}
                    onChange={e => setPositionInputs(prev => ({ ...prev, [key]: e.target.value }))}
                    onBlur={e => {
                      const newPos = parseInt(e.target.value, 10);
                      if (!isNaN(newPos) && newPos >= 1 && newPos <= reorderList.length && newPos !== i + 1) {
                        const next = [...reorderList];
                        const [moved] = next.splice(i, 1);
                        next.splice(newPos - 1, 0, moved);
                        setReorderList(next);
                        setPositionInputs({});
                      } else {
                        setPositionInputs(prev => { const p = {...prev}; delete p[key]; return p; });
                      }
                    }}
                    onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }}
                    onClick={e => e.stopPropagation()}
                    style={{
                      width: 44,
                      padding: '3px 4px',
                      border: '1.5px solid rgba(27,67,50,0.15)',
                      borderRadius: 6,
                      fontSize: 11,
                      color: '#1b4332',
                      textAlign: 'center',
                      background: '#faf9f5',
                      fontFamily: "'DM Sans', sans-serif",
                      outline: 'none',
                      flexShrink: 0,
                      cursor: 'text',
                    }}
                  />
                  {imgUrl ? (
                    <img src={imgUrl} alt="" style={{width:32,height:42,objectFit:'cover',borderRadius:4,flexShrink:0}} loading="lazy"/>
                  ) : (
                    <div style={{width:32,height:42,borderRadius:4,background:'rgba(27,67,50,0.08)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,flexShrink:0}}>
                      {reorderType==='bundles' ? '📦' : '✦'}
                    </div>
                  )}
                  <span style={{flex:1,fontSize:13,color:'#1a1712',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{name}</span>
                  {item.comingSoon && <span style={{fontSize:9,color:'#b8965a',background:'rgba(184,150,90,0.12)',border:'1px solid rgba(184,150,90,0.3)',padding:'2px 8px',borderRadius:8,flexShrink:0,fontWeight:600}}>Coming Soon</span>}
                  {item.tags?.includes('Featured') && <span style={{fontSize:9,color:'#2d6a4f',background:'rgba(45,106,79,0.08)',padding:'2px 8px',borderRadius:8,flexShrink:0}}>Featured</span>}
                  {isOut && <span style={{fontSize:9,color:'#b44',background:'rgba(180,60,60,0.07)',padding:'2px 8px',borderRadius:8,flexShrink:0}}>Out of Stock</span>}
                </div>
              );
            })}
          </div>
        </div>
        <Toast t={toast}/>
      </div>
    );
  }

  /* ── LOGIN ── */
  if (view==='login') return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',display:'flex',alignItems:'center',justifyContent:'center',padding:24,fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground/>
      <div style={{position:'relative',zIndex:1,background:'#fff',border:'1px solid rgba(27,67,50,0.1)',borderRadius:20,padding:'48px 44px',maxWidth:420,width:'100%',textAlign:'center',boxShadow:'0 20px 60px rgba(27,67,50,0.1)'}}>
        <Image src="/logo.png" alt="Logo" width={72} height={72} style={{height:72,width:'auto',margin:'0 auto 20px'}}/>
        <h1 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:28,fontWeight:500,color:'#1b4332',margin:'0 0 6px'}}>Admin Panel</h1>
        <p style={{fontSize:13,color:'#6b6460',margin:'0 0 32px',lineHeight:1.6}}>Sign in to manage your collection &amp; combos.</p>
        <input type="password" placeholder="Password" value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()} autoFocus
          style={{width:'100%',padding:'14px 18px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.12)',borderRadius:12,fontSize:14,fontFamily:"'DM Sans',sans-serif",color:'#1a1712',outline:'none',textAlign:'center',letterSpacing:2,marginBottom:12,transition:'border-color .2s'}}
          onFocus={e=>e.target.style.borderColor='#1b4332'} onBlur={e=>e.target.style.borderColor='rgba(27,67,50,0.12)'}/>
        {pwErr && <p style={{fontSize:12,color:'#c44',marginBottom:12}}>{pwErr}</p>}
        <button onClick={login} disabled={loading} style={{width:'100%',padding:14,background:'#1b4332',border:'none',borderRadius:12,color:'#fff',fontSize:13,fontWeight:500,letterSpacing:1,textTransform:'uppercase',cursor:'pointer',opacity:loading?.6:1}}>
          {loading?'Signing in…':'Sign In'}
        </button>
        <div dir="rtl" style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:18,color:'rgba(27,67,50,0.2)',marginTop:28}}>مكتبة النور</div>
      </div>
    </div>
  );

  /* ── DASHBOARD ── */
  return (
    <div style={{position:'relative',minHeight:'100vh',background:'#faf9f5',fontFamily:"'DM Sans',sans-serif"}}>
      <PageBackground subtle/>
      <header style={{position:'sticky',top:0,zIndex:40,height:68,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 clamp(20px,5vw,48px)',background:'rgba(250,249,245,0.92)',backdropFilter:'blur(12px)',borderBottom:'1px solid rgba(27,67,50,0.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Image src="/logo.png" alt="Logo" width={36} height={36} style={{height:36,width:'auto'}}/>
          <div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>Maktabah An Noor</div>
            <div style={{fontSize:10,color:'#b8965a',letterSpacing:'1.5px',textTransform:'uppercase'}}>Admin Panel</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <Link href="/" style={{textDecoration:'none',padding:'9px 18px',border:'1.5px solid rgba(27,67,50,0.15)',borderRadius:20,fontSize:11,color:'#6b6460',letterSpacing:.5,textTransform:'uppercase',transition:'all .2s'}}>View Site</Link>
          {tab==='books' && <Btn variant="ghost" onClick={exportBooksCsv}>Export CSV</Btn>}
          {tab==='books' && <Btn variant="ghost" onClick={cleanupMeta}>⚠ Fix Save Errors</Btn>}
          {tab==='books' && <Btn variant="ghost" onClick={()=>openReorder('books')}>⠿ Reorder</Btn>}
          {tab==='bundles' && <Btn variant="ghost" onClick={()=>openReorder('bundles')}>⠿ Reorder</Btn>}
          {tab==='accessories' && <Btn variant="ghost" onClick={()=>openReorder('accessories')}>⠿ Reorder</Btn>}
          {tab==='clothing' && <Btn variant="ghost" onClick={()=>openReorder('clothing')}>⠿ Reorder</Btn>}
          {tab==='ebooks' && <Btn variant="ghost" onClick={()=>openReorder('ebooks')}>⠿ Reorder</Btn>}
          {tab==='books'
            ? <Btn onClick={()=>{setEditSlug(null);setForm(EMPTY_BOOK);setImgMode('url');setView('bookEditor');}}>+ Add Book</Btn>
            : tab==='ebooks'
              ? <Btn onClick={()=>{setEditEbookSlug(null);setEbookForm(EMPTY_EBOOK);setEbookImgMode('url');setEbookGalleryImgMode('upload');setEbookGalleryInput('');setView('ebookEditor');}}>+ Add E-Book</Btn>
              : tab==='bundles'
              ? <Btn onClick={()=>{setEditBundleId(null);setEditBundleSlug('');setBundleSlugInput('');setBundleForm(EMPTY_BUNDLE);setBundleBookSearch('');setBundleBookPage(1);setView('bundleEditor');}}>+ Create Combo</Btn>
              : tab==='slides'
                ? <Btn onClick={()=>{setEditSlideId(null);setSlideForm(EMPTY_SLIDE);setSlideImgMode('url');setView('slideEditor');}}>+ Add Slide</Btn>
                : tab==='accessories'
                  ? <Btn onClick={()=>{setEditAccId(null);setAccForm(EMPTY_ACCESSORY);setAccImgMode('url');setAccGalleryImgMode('upload');setAccGalleryInput('');setView('accEditor');}}>+ Add Accessory</Btn>
                  : tab==='clothing'
                    ? <Btn onClick={()=>{setEditClothId(null);setClothForm(EMPTY_CLOTHING);setClothImgMode('url');setClothGalleryImgMode('upload');setClothGalleryInput('');setView('clothEditor');}}>+ Add Clothing</Btn>
                    : tab==='categories'
                      ? <Btn onClick={()=>{setAddingCategory(true);setNewCategoryInput('');}}>+ Add Category</Btn>
                      : tab==='currencies'
                        ? <Btn onClick={updateCurrenciesFromFrankfurter} disabled={currencySyncing}>{currencySyncing ? 'Updating Rates…' : '↻ Update prices to match current exchange'}</Btn>
                        : null
          }
          <Btn variant="ghost" onClick={()=>{setSession('');setView('login');try{localStorage.removeItem('mn_admin_session');}catch{}}}>Log Out</Btn>
        </div>
      </header>

      <div style={{position:'relative',zIndex:1,maxWidth:1100,margin:'0 auto',padding:'40px clamp(20px,5vw,48px) 80px'}}>
        {/* Stats */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:12,marginBottom:36}}>
          {[{num:stats.total,label:'Total Books',ar:'كتاب'},{num:stats.inStock,label:'In Stock',ar:'متاح'},{num:stats.out,label:'Out of Stock',ar:'غير متاح'},{num:stats.cats,label:'Categories',ar:'تصنيف'},{num:stats.bundles,label:'Combos',ar:'حزم'},{num:stats.pendingOrders,label:'Pending Orders',ar:'طلبات'}].map((s,i)=>(
            <div key={i} style={{background:'#fff',border:'1px solid rgba(27,67,50,0.07)',borderRadius:16,padding:'20px 16px',boxShadow:'0 2px 12px rgba(27,67,50,0.04)',display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:8}}>
              <div>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:36,fontWeight:400,color:'#1b4332',lineHeight:1,marginBottom:4}}>{s.num}</div>
                <div style={{fontSize:9,letterSpacing:'1.5px',textTransform:'uppercase',color:'#a09890'}}>{s.label}</div>
              </div>
              <div style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:24,color:'rgba(184,150,90,0.28)',lineHeight:1}}>{s.ar}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{display:'flex',gap:4,marginBottom:24,background:'rgba(27,67,50,0.05)',borderRadius:30,padding:4,width:'fit-content',flexWrap:'wrap'}}>
          {[{id:'books',label:`Books (${books.length})`},{id:'ebooks',label:`E-Books (${ebooks.length})`},{id:'categories',label:`Categories (${taxonomy.categories?.length || 0})`},{id:'bundles',label:`Combos (${bundles.length})`},{id:'slides',label:'Homepage'},{id:'accessories',label:`Accessories (${accessories.length})`},{id:'clothing',label:`Clothing (${clothing.length})`},{id:'coupons',label:`Coupons (${coupons.length})`},{id:'orders',label:`Orders (${orders.length}${orders.filter(o=>getOrderStatus(o)==='pending').length>0?` · ${orders.filter(o=>getOrderStatus(o)==='pending').length} pending`:''})`},{id:'reviews',label:`Reviews (${reviews.length}${pendingReviews.length>0?` · ${pendingReviews.length} pending`:''})`},{id:'users',label:`Customers & Interests (${users.length})`},{id:'sale',label:`Sale Bar & Timer${saleBar.enabled ? ' • Active' : ''}`},{id:'currencies',label:`Currencies (${currencies.filter(c=>c.visible).length} visible)`}].map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{padding:'9px 22px',borderRadius:26,border:'none',background:tab===t.id?'#1b4332':'transparent',color:tab===t.id?'#fff':'#6b6460',fontSize:12,fontWeight:tab===t.id?500:300,letterSpacing:.5,cursor:'pointer',transition:'all .2s',fontFamily:"'DM Sans',sans-serif"}}>
              {t.label}
            </button>
          ))}
        </div>

        {/* BOOKS LIST */}
        {tab==='books' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:500,color:'#1b4332'}}>Book Collection</div>
              <div style={{position:'relative',maxWidth:260}}>
                <svg style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',width:14,height:14,color:'#a09890'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                <input type="text" placeholder="Search books…" value={search} onChange={e=>{setSearch(e.target.value);setBookPage(1);}}
                  style={{width:'100%',padding:'8px 14px 8px 36px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.1)',borderRadius:30,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:'#1a1712',outline:'none'}}/>
              </div>
              <button
                onClick={async()=>{
                  const r=await fetch('/api/admin/sync-stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
                  const d=await r.json();
                  alert(d.success?`✅ Synced ${d.synced} of ${d.total} book counters.`:`Error: ${d.error}`);
                  loadBooks();
                }}
                style={{padding:'8px 16px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.2)',background:'transparent',color:'#1b4332',fontSize:12,cursor:'pointer',whiteSpace:'nowrap'}}
              >Sync Stock</button>
            </div>
            {selected.size > 0 && (
              <div style={{padding:'12px 24px',background:'rgba(27,67,50,0.05)',borderBottom:'1px solid rgba(27,67,50,0.07)',display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>
                <span style={{fontSize:12,color:'#1b4332',fontWeight:500}}>{selected.size} selected</span>
                <button onClick={bulkMarkOutOfStock} style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.2)',background:'transparent',color:'#1b4332',fontSize:11,cursor:'pointer'}}>Mark Out of Stock</button>
                <button onClick={bulkDelete} style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(180,60,60,0.3)',background:'transparent',color:'#b44',fontSize:11,cursor:'pointer'}}>Delete Selected</button>
                <button onClick={()=>setSelected(new Set())} style={{padding:'6px 14px',borderRadius:20,border:'none',background:'transparent',color:'#a09890',fontSize:11,cursor:'pointer'}}>Clear</button>
              </div>
            )}
            {books.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <div style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:56,color:'rgba(27,67,50,0.08)',marginBottom:12}}>الكتب</div>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No books yet.</p>
                <Btn onClick={()=>{setEditSlug(null);setForm(EMPTY_BOOK);setImgMode('url');setView('bookEditor');}}>+ Add First Book</Btn>
              </div>
            ) : (
              <div>
                <div style={{display:'flex',alignItems:'center',gap:14,padding:'10px 24px',borderBottom:'1px solid rgba(27,67,50,0.05)',background:'rgba(27,67,50,0.015)'}}>
                  <input type="checkbox" checked={pagedBooks.length>0 && pagedBooks.every(b=>selected.has(b.slug))} onChange={toggleSelectAllVisible}
                    style={{width:16,height:16,accentColor:'#1b4332',cursor:'pointer'}}/>
                  <span style={{fontSize:10,color:'#a09890',letterSpacing:1,textTransform:'uppercase'}}>Select all on this page</span>
                </div>
                {pagedBooks.map((b,i)=>(
                  <div key={b.slug} style={{display:'flex',alignItems:'center',gap:14,padding:'14px 24px',borderBottom:i<pagedBooks.length-1?'1px solid rgba(27,67,50,0.05)':'none',transition:'background .15s'}}
                    onMouseEnter={e=>e.currentTarget.style.background='rgba(27,67,50,0.02)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                    <input type="checkbox" checked={selected.has(b.slug)} onChange={()=>toggleSelect(b.slug)} style={{width:16,height:16,accentColor:'#1b4332',cursor:'pointer',flexShrink:0}}/>
                    <div style={{width:40,height:54,borderRadius:5,overflow:'hidden',flexShrink:0,background:'linear-gradient(155deg,#2d6a4f,#1b4332)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                      {b.coverUrl?<img src={b.coverUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>:<span style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:16,color:'#d4ab70'}}>ك</span>}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4,flexWrap:'wrap'}}>
                        <span style={{fontSize:14,color:'#1a1712',fontWeight:400,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',maxWidth:240}}>{b.title}</span>
                        {b.comingSoon && <span style={{fontSize:9,color:'#fff',background:'#b8965a',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase',fontWeight:600}}>Coming Soon</span>}
                        {b.sku && <span style={{fontSize:9,color:'#a09890',background:'rgba(27,67,50,0.05)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>{b.sku}</span>}
                        {b.offerType && <OfferBadge type={b.offerType}/>}
                        {b.visible === false && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>Hidden</span>}
                      </div>
                      <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                        {getBookCategories(b).map(c => (
                          <span key={c} style={{padding:'2px 10px',background:'rgba(27,67,50,0.07)',borderRadius:10,fontSize:9,color:'#1b4332',fontWeight:500,letterSpacing:.8,textTransform:'uppercase'}}>{c}</span>
                        ))}
                        <span style={{fontSize:11,color:'#a09890'}}>{b.language}</span>
                        {b.author && <span style={{fontSize:11,color:'#a09890'}}>{b.author}</span>}
                        {b.tags?.map(t=><span key={t} style={{padding:'1px 7px',background:'rgba(184,150,90,0.1)',borderRadius:10,fontSize:9,color:'#b8965a',textTransform:'uppercase',letterSpacing:.6}}>{t}</span>)}
                      </div>
                    </div>
                    <div style={{textAlign:'right',flexShrink:0,minWidth:100}}>
                      {b.comingSoon ? (
                        <div style={{fontSize:13,color:'#b8965a',fontWeight:600}}>Coming Soon</div>
                      ) : (
                        <>
                          {b.mrp && b.price && b.mrp > b.price && <div style={{fontSize:11,color:'#a09890',textDecoration:'line-through'}}>₹{Number(b.mrp).toLocaleString('en-IN')}</div>}
                          {(b.price||b.mrp) && <div style={{fontSize:14,color:'#1b4332',fontWeight:500}}>₹{Number(b.price||b.mrp).toLocaleString('en-IN')}</div>}
                        </>
                      )}
                    </div>
                    <div style={{flexShrink:0}}>
                      {b.comingSoon ? (
                        <div style={{fontSize:11,fontWeight:500,color:'#b8965a',marginBottom:2}}>Coming Soon</div>
                      ) : (
                        <>
                          <div style={{fontSize:11,fontWeight:500,color:b.inStock?'#2d6a4f':'#b44',marginBottom:2}}>{b.inStock?'In Stock':'Out'}</div>
                          {b.stockCount !== undefined && <div style={{fontSize:10,color:'#a09890'}}>{b.stockCount} units</div>}
                        </>
                      )}
                      {views[b.slug] > 0 && <div style={{fontSize:10,color:'#a09890',marginTop:2}}>👁 {views[b.slug]} views</div>}
                    </div>
                    <div style={{display:'flex',gap:6,flexShrink:0,flexWrap:'wrap',alignItems:'center'}}>
                      <button onClick={()=>copyBookToEbook(b)} style={{padding:'5px 10px',borderRadius:20,border:'1.5px solid rgba(184,150,90,0.3)',background:'rgba(184,150,90,0.07)',color:'#b8965a',fontSize:10,cursor:'pointer',letterSpacing:.5,textTransform:'uppercase',transition:'all .2s',flexShrink:0,whiteSpace:'nowrap'}} title="Copy all details to a new E-Book">
                        Copy to E-Book
                      </button>
                      <button onClick={()=>toggleBookVisible(b.slug,b.visible===false)} style={{padding:'5px 12px',borderRadius:20,border:`1.5px solid ${b.visible!==false?'rgba(45,106,79,0.3)':'rgba(27,67,50,0.15)'}`,background:b.visible!==false?'rgba(45,106,79,0.07)':'transparent',color:b.visible!==false?'#2d6a4f':'#6b6460',fontSize:10,cursor:'pointer',letterSpacing:.8,textTransform:'uppercase',transition:'all .2s',flexShrink:0}}>
                        {b.visible!==false?'Visible':'Hidden'}
                      </button>
                      <button onClick={()=>openEditBook(b.slug)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(27,67,50,0.07)';e.currentTarget.style.color='#1b4332';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                      </button>
                      <button onClick={()=>delBook(b.slug)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(180,60,60,0.07)';e.currentTarget.style.color='#b44';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                      </button>
                    </div>
                  </div>
                ))}
                {totalBookPages > 1 && (
                  <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'18px 24px'}}>
                    <button onClick={()=>setBookPage(p=>Math.max(1,p-1))} disabled={bookPage===1}
                      style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:bookPage===1?'#c9c4be':'#1b4332',fontSize:12,cursor:bookPage===1?'default':'pointer'}}>← Prev</button>
                    <span style={{fontSize:12,color:'#6b6460'}}>Page {bookPage} of {totalBookPages}</span>
                    <button onClick={()=>setBookPage(p=>Math.min(totalBookPages,p+1))} disabled={bookPage===totalBookPages}
                      style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:bookPage===totalBookPages?'#c9c4be':'#1b4332',fontSize:12,cursor:bookPage===totalBookPages?'default':'pointer'}}>Next →</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* E-BOOKS LIST */}
        {tab==='ebooks' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:500,color:'#1b4332'}}>E-Book Collection</div>
              <div style={{position:'relative',maxWidth:260}}>
                <svg style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',width:14,height:14,color:'#a09890'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                <input type="text" placeholder="Search e-books…" value={ebookSearch} onChange={e=>{setEbookSearch(e.target.value);setEbookPage(1);}}
                  style={{width:'100%',padding:'8px 14px 8px 36px',background:'#faf9f5',border:'1.5px solid rgba(27,67,50,0.1)',borderRadius:30,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:'#1a1712',outline:'none'}}/>
              </div>
            </div>
            {ebooks.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <div style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:56,color:'rgba(27,67,50,0.08)',marginBottom:12}}>الكتب</div>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No e-books yet.</p>
                <Btn onClick={()=>{setEditEbookSlug(null);setEbookForm(EMPTY_EBOOK);setEbookImgMode('url');setEbookGalleryImgMode('upload');setEbookGalleryInput('');setView('ebookEditor');}}>+ Add First E-Book</Btn>
              </div>
            ) : (() => {
              const q = ebookSearch.trim().toLowerCase();
              const filtered = q ? ebooks.filter(b=>b.title?.toLowerCase().includes(q)||b.author?.toLowerCase().includes(q)) : ebooks;
              const EBOOK_PAGE_SIZE = 20;
              const totalEbookPages = Math.max(1,Math.ceil(filtered.length/EBOOK_PAGE_SIZE));
              const pagedEbooks = filtered.slice((ebookPage-1)*EBOOK_PAGE_SIZE, ebookPage*EBOOK_PAGE_SIZE);
              return (
                <div>
                  {pagedEbooks.map((b,i)=>(
                    <div key={b.slug} style={{display:'flex',alignItems:'center',gap:14,padding:'14px 24px',borderBottom:i<pagedEbooks.length-1?'1px solid rgba(27,67,50,0.05)':'none',transition:'background .15s'}}
                      onMouseEnter={e=>e.currentTarget.style.background='rgba(27,67,50,0.02)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                      <div style={{width:40,height:54,borderRadius:5,overflow:'hidden',flexShrink:0,background:'linear-gradient(155deg,#2d6a4f,#1b4332)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {b.coverUrl?<img src={b.coverUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>:<span style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:16,color:'#d4ab70'}}>ك</span>}
                      </div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4,flexWrap:'wrap'}}>
                          <span style={{fontSize:14,color:'#1a1712',fontWeight:400,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',maxWidth:240}}>{b.title}</span>
                          {b.comingSoon && <span style={{fontSize:9,color:'#fff',background:'#b8965a',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase',fontWeight:600}}>Coming Soon</span>}
                          {b.sku && <span style={{fontSize:9,color:'#a09890',background:'rgba(27,67,50,0.05)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>{b.sku}</span>}
                          {b.offerType && <OfferBadge type={b.offerType}/>}
                          {b.visible === false && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>Hidden</span>}
                        </div>
                        <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                          {getBookCategories(b).map(c=>(
                            <span key={c} style={{padding:'2px 10px',background:'rgba(27,67,50,0.07)',borderRadius:10,fontSize:9,color:'#1b4332',fontWeight:500,letterSpacing:.8,textTransform:'uppercase'}}>{c}</span>
                          ))}
                          <span style={{fontSize:11,color:'#a09890'}}>{b.language}</span>
                          {b.author && <span style={{fontSize:11,color:'#a09890'}}>{b.author}</span>}
                        </div>
                      </div>
                      <div style={{textAlign:'right',flexShrink:0,minWidth:100}}>
                        {b.comingSoon ? (
                          <div style={{fontSize:13,color:'#b8965a',fontWeight:600}}>Coming Soon</div>
                        ) : (
                          <>
                            {b.mrp && b.price && b.mrp > b.price && <div style={{fontSize:11,color:'#a09890',textDecoration:'line-through'}}>₹{Number(b.mrp).toLocaleString('en-IN')}</div>}
                            {(b.price||b.mrp) && <div style={{fontSize:14,color:'#1b4332',fontWeight:500}}>₹{Number(b.price||b.mrp).toLocaleString('en-IN')}</div>}
                          </>
                        )}
                      </div>
                      <div style={{flexShrink:0}}>
                        {b.comingSoon ? (
                          <div style={{fontSize:11,fontWeight:500,color:'#b8965a',marginBottom:2}}>Coming Soon</div>
                        ) : (
                          <div style={{fontSize:11,fontWeight:500,color:'#2d6a4f',marginBottom:2}}>E-Book</div>
                        )}
                      </div>
                      <div style={{display:'flex',gap:6,flexShrink:0}}>
                        <button onClick={()=>toggleEbookVisible(b.slug,b.visible===false)} style={{padding:'5px 12px',borderRadius:20,border:`1.5px solid ${b.visible!==false?'rgba(45,106,79,0.3)':'rgba(27,67,50,0.15)'}`,background:b.visible!==false?'rgba(45,106,79,0.07)':'transparent',color:b.visible!==false?'#2d6a4f':'#6b6460',fontSize:10,cursor:'pointer',letterSpacing:.8,textTransform:'uppercase',transition:'all .2s',flexShrink:0}}>
                          {b.visible!==false?'Visible':'Hidden'}
                        </button>
                        <button onClick={()=>openEditEbook(b.slug)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(27,67,50,0.07)';e.currentTarget.style.color='#1b4332';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                        </button>
                        <button onClick={()=>delEbook(b.slug)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(180,60,60,0.07)';e.currentTarget.style.color='#b44';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                        </button>
                      </div>
                    </div>
                  ))}
                  {totalEbookPages > 1 && (
                    <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'18px 24px'}}>
                      <button onClick={()=>setEbookPage(p=>Math.max(1,p-1))} disabled={ebookPage===1}
                        style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:ebookPage===1?'#c9c4be':'#1b4332',fontSize:12,cursor:ebookPage===1?'default':'pointer'}}>← Prev</button>
                      <span style={{fontSize:12,color:'#6b6460'}}>Page {ebookPage} of {totalEbookPages}</span>
                      <button onClick={()=>setEbookPage(p=>Math.min(totalEbookPages,p+1))} disabled={ebookPage===totalEbookPages}
                        style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:ebookPage===totalEbookPages?'#c9c4be':'#1b4332',fontSize:12,cursor:ebookPage===totalEbookPages?'default':'pointer'}}>Next →</button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}


        {/* BUNDLES LIST */}
        {tab==='bundles' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)'}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:500,color:'#1b4332'}}>Combo Deals</div>
            </div>
            {bundles.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <div style={{fontSize:48,marginBottom:12,opacity:.2}}>📦</div>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No combos yet. Create your first combo deal.</p>
                <Btn onClick={()=>{setEditBundleId(null);setEditBundleSlug('');setBundleSlugInput('');setBundleForm(EMPTY_BUNDLE);setBundleBookSearch('');setBundleBookPage(1);setView('bundleEditor');}}>+ Create First Combo</Btn>
              </div>
            ) : (
              <div>
                {bundles.map((b,i)=>{
                  const firstCover = b.bookSlugs?.length ? books.find(bk => bk.slug === b.bookSlugs[0])?.coverUrl : null;
                  return (
                  <div key={b.id} style={{display:'flex',alignItems:'center',gap:16,padding:'16px 24px',borderBottom:i<bundles.length-1?'1px solid rgba(27,67,50,0.05)':'none',transition:'background .15s'}}
                    onMouseEnter={e=>e.currentTarget.style.background='rgba(27,67,50,0.02)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                    <div style={{width:44,height:44,borderRadius:10,background:'linear-gradient(135deg,#2d6a4f,#b8965a)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,overflow:'hidden'}}>
                      {firstCover ? <img src={firstCover} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/> : <span style={{fontSize:18}}>📦</span>}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                        <span style={{fontSize:15,color:'#1a1712',fontWeight:400}}>{b.name}</span>
                        {b.sku && <span style={{fontSize:9,color:'#a09890',background:'rgba(27,67,50,0.05)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>{b.sku}</span>}
                        <OfferBadge type={b.offerType}/>
                        {!b.active && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>Hidden</span>}
                      </div>
                      <div style={{fontSize:12,color:'#a09890',display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                        <span>{b.bookSlugs?.length || 0} books · {b.stockCount} units in stock</span>
                        <a href={`/combo/${b.slug || b.id}`} target="_blank" rel="noopener noreferrer"
                          style={{fontSize:11,color:'#b8965a',textDecoration:'none',display:'inline-flex',alignItems:'center',gap:2}}
                          onMouseEnter={e=>e.currentTarget.style.textDecoration='underline'}
                          onMouseLeave={e=>e.currentTarget.style.textDecoration='none'}>
                          /combo/{b.slug || b.id} ↗
                        </a>
                      </div>
                    </div>
                    <div style={{textAlign:'right',flexShrink:0,minWidth:120}}>
                      {b.totalMrp && <div style={{fontSize:11,color:'#a09890',textDecoration:'line-through'}}>₹{Number(b.totalMrp).toLocaleString('en-IN')} individually</div>}
                      <div style={{fontSize:15,color:'#1b4332',fontWeight:500}}>₹{Number(b.bundlePrice).toLocaleString('en-IN')} combo</div>
                      {b.totalMrp && b.bundlePrice && <div style={{fontSize:10,color:'#2d6a4f'}}>Save ₹{(b.totalMrp-b.bundlePrice).toLocaleString('en-IN')}</div>}
                    </div>
                    <div style={{display:'flex',gap:6,flexShrink:0,alignItems:'center'}}>
                      <button onClick={()=>toggleBundleActive(b.id,!b.active)} style={{padding:'5px 12px',borderRadius:20,border:`1.5px solid ${b.active?'rgba(45,106,79,0.3)':'rgba(27,67,50,0.15)'}`,background:b.active?'rgba(45,106,79,0.07)':'transparent',color:b.active?'#2d6a4f':'#6b6460',fontSize:10,cursor:'pointer',letterSpacing:.8,textTransform:'uppercase',transition:'all .2s'}}>
                        {b.active?'Active':'Hidden'}
                      </button>
                      <button onClick={()=>openEditBundle(b.id)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(27,67,50,0.07)';e.currentTarget.style.color='#1b4332';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                      </button>
                      <button onClick={()=>delBundle(b.id)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(180,60,60,0.07)';e.currentTarget.style.color='#b44';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* HOMEPAGE PICKS + SLIDES */}
        {tab==='slides' && (
          <>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}}>
            <BookPicker
              title="Featured Books" max={4}
              hint="Shown in the 'Featured Books' section on the homepage. Pick up to 4 — if you don't pick any, books tagged 'Featured' are shown automatically instead."
              selected={picks.featured} books={books}
              onChange={(next)=>setPicks(p=>({...p,featured:next}))}
            />
            <BookPicker
              title="New Arrivals" max={4}
              hint="Shown in the 'New Arrivals' section on the homepage. Pick up to 4 — if you don't pick any, books tagged 'New Arrival' are shown automatically instead."
              selected={picks.newArrivals} books={books}
              onChange={(next)=>setPicks(p=>({...p,newArrivals:next}))}
            />
          </div>
          <div style={{display:'flex',justifyContent:'flex-end',marginBottom:20}}>
            <Btn onClick={savePicks} disabled={loading}>{loading?'Saving…':'Save Homepage Picks'}</Btn>
          </div>

          {/* ── BROWSE BY TOPIC EDITOR ── */}
          <Card title="Browse by Topic">
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              Each category on the homepage has its own box with its Arabic calligraphy translation above.
              Edit the Arabic translation directly on any box, reorder using drag or the ▲/▼ buttons, or add new categories below.
            </p>

            {/* Current boxes grid */}
            {(homeCats === null ? [] : homeCats).length > 0 && (
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(210px, 1fr))',gap:14,marginBottom:18}}>
                {(homeCats || []).map((cat, i) => {
                  const catName = typeof cat === 'string' ? cat : (cat?.name || '');
                  const catAr = typeof cat === 'string' ? getCategoryArabic(cat) : (cat?.ar || getCategoryArabic(catName));
                  return (
                    <div
                      key={catName + i}
                      draggable
                      onDragStart={() => setHomeCatDragIdx(i)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => {
                        if (homeCatDragIdx === null || homeCatDragIdx === i) return;
                        const next = [...homeCats];
                        const [moved] = next.splice(homeCatDragIdx, 1);
                        next.splice(i, 0, moved);
                        setHomeCats(next); setHomeCatDragIdx(null);
                      }}
                      onDragEnd={() => setHomeCatDragIdx(null)}
                      style={{
                        background: '#1b4332',
                        border: '1.5px solid rgba(184,150,90,0.38)',
                        borderRadius: 14,
                        padding: '16px 14px',
                        textAlign: 'center',
                        position: 'relative',
                        boxShadow: '0 4px 16px rgba(27,67,50,0.12)',
                        cursor: 'grab',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        minHeight: 155,
                      }}
                    >
                      {/* Top Action Bar */}
                      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
                        <span style={{color:'rgba(212,171,112,0.6)',fontSize:14,userSelect:'none',cursor:'grab'}}>⠿</span>
                        <div style={{display:'flex',gap:4}}>
                          <button
                            type="button"
                            onClick={() => { if (i===0) return; const n=[...homeCats]; [n[i-1],n[i]]=[n[i],n[i-1]]; setHomeCats(n); }}
                            disabled={i===0}
                            title="Move earlier"
                            style={{width:22,height:20,border:'1px solid rgba(255,255,255,0.2)',borderRadius:4,background:'rgba(255,255,255,0.06)',color:i===0?'rgba(255,255,255,0.2)':'#fff',fontSize:9,cursor:i===0?'default':'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>▲</button>
                          <button
                            type="button"
                            onClick={() => { if (i===homeCats.length-1) return; const n=[...homeCats]; [n[i],n[i+1]]=[n[i+1],n[i]]; setHomeCats(n); }}
                            disabled={i===homeCats.length-1}
                            title="Move later"
                            style={{width:22,height:20,border:'1px solid rgba(255,255,255,0.2)',borderRadius:4,background:'rgba(255,255,255,0.06)',color:i===homeCats.length-1?'rgba(255,255,255,0.2)':'#fff',fontSize:9,cursor:i===homeCats.length-1?'default':'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>▼</button>
                          <button
                            type="button"
                            onClick={() => setHomeCats(homeCats.filter((_,j) => j !== i))}
                            title="Remove box"
                            style={{width:22,height:20,border:'1px solid rgba(255,100,100,0.3)',borderRadius:4,background:'rgba(255,100,100,0.12)',color:'#ff9999',fontSize:10,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
                        </div>
                      </div>

                      {/* Arabic Translation Above (Editable) */}
                      <div style={{marginBottom:6}}>
                        <input
                          type="text"
                          dir="rtl"
                          value={catAr}
                          placeholder="Arabic (e.g. حديث)"
                          onChange={e => {
                            const val = e.target.value;
                            const next = [...homeCats];
                            next[i] = { name: catName, ar: val };
                            setHomeCats(next);
                          }}
                          style={{
                            fontFamily:"'Noto Naskh Arabic',serif",
                            fontSize:26,
                            color:'#d4ab70',
                            background:'rgba(255,255,255,0.06)',
                            border:'1px dashed rgba(212,171,112,0.4)',
                            borderRadius:8,
                            padding:'4px 8px',
                            textAlign:'center',
                            width:'100%',
                            outline:'none',
                            lineHeight:1.3,
                          }}
                        />
                        <div style={{fontSize:9,color:'rgba(212,171,112,0.6)',marginTop:3,letterSpacing:.5,textTransform:'uppercase'}}>Arabic Translation</div>
                      </div>

                      {/* Category Name Below */}
                      <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,color:'#fff',fontWeight:500,marginTop:6,borderTop:'1px solid rgba(255,255,255,0.1)',paddingTop:8}}>
                        {catName}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add to Browse by Topic bar */}
            <div style={{display:'flex',gap:10,alignItems:'center',background:'rgba(27,67,50,0.03)',border:'1px solid rgba(27,67,50,0.1)',borderRadius:12,padding:'12px 16px',marginBottom:14,flexWrap:'wrap'}}>
              <div style={{flex:1,minWidth:160}}>
                <select
                  value={newTopicCat}
                  onChange={e => {
                    const v = e.target.value;
                    setNewTopicCat(v);
                    if (v && !newTopicAr) {
                      setNewTopicAr(getCategoryArabic(v));
                    }
                  }}
                  style={{width:'100%',padding:'9px 12px',background:'#fff',border:'1.5px solid rgba(27,67,50,0.15)',borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:'#1a1712',outline:'none',cursor:'pointer'}}>
                  <option value="">Select category to add…</option>
                  {taxonomy.categories.filter(c => !(homeCats||[]).some(h => (typeof h === 'string' ? h : h.name) === c)).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div style={{width:160}}>
                <input
                  type="text"
                  dir="rtl"
                  placeholder="Arabic translation"
                  value={newTopicAr}
                  onChange={e => setNewTopicAr(e.target.value)}
                  style={{width:'100%',padding:'9px 12px',background:'#fff',border:'1.5px solid rgba(27,67,50,0.15)',borderRadius:10,fontSize:14,fontFamily:"'Noto Naskh Arabic',serif",color:'#b8965a',textAlign:'center',outline:'none'}}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newTopicCat.trim()) return;
                  const name = newTopicCat.trim();
                  const ar = newTopicAr.trim() || getCategoryArabic(name);
                  setHomeCats([...(homeCats||[]), { name, ar }]);
                  setNewTopicCat('');
                  setNewTopicAr('');
                }}
                disabled={!newTopicCat.trim()}
                style={{padding:'9px 20px',borderRadius:20,border:'none',background:newTopicCat.trim()?'#1b4332':'rgba(27,67,50,0.2)',color:'#fff',fontSize:12,fontWeight:500,cursor:newTopicCat.trim()?'pointer':'default',fontFamily:"'DM Sans',sans-serif"}}>                + Add Box
              </button>
            </div>

            {(homeCats||[]).length === 0 && (
              <p style={{fontSize:12,color:'#a09890',margin:'4px 0 12px',fontStyle:'italic'}}>
                No categories selected — the homepage will auto-show categories from the Categories tab.
              </p>
            )}

            <div style={{display:'flex',justifyContent:'flex-end'}}>
              <Btn onClick={saveHomeCats} disabled={homeCatsSaving}>
                {homeCatsSaving ? 'Saving…' : 'Save Browse by Topic'}
              </Btn>
            </div>
          </Card>
          <div style={{marginBottom:20}}/>

          <Card title={`Instagram Posts (${igPosts.length}/6)`}>
            <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 14px',lineHeight:1.6}}>
              Add a post link (open the post on Instagram → "Copy Link") plus a thumbnail image (right-click the post's photo → "Copy Image Address", or upload it anywhere and paste the link) — this fills the tile grid near the top of the homepage <i>and</i> the "From Our Instagram" section further down. Without a thumbnail, that tile stays as a placeholder.
            </p>
            {igPosts.length > 0 && (
              <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:14}}>
                {igPosts.map(p => (
                  <div key={p.url} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 12px',borderRadius:8,background:'rgba(27,67,50,0.04)'}}>
                    {p.image ? <img src={p.image} alt="" style={{width:32,height:32,objectFit:'cover',borderRadius:4,flexShrink:0}} loading="lazy"/> : <div style={{width:32,height:32,borderRadius:4,background:'rgba(27,67,50,0.1)',flexShrink:0}}/>}
                    <span style={{flex:1,fontSize:12,color:'#1a1712',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{p.url}</span>
                    <button onClick={()=>removeIgPost(p.url)} style={{width:26,height:26,borderRadius:6,border:'1px solid rgba(27,67,50,0.15)',background:'transparent',cursor:'pointer',flexShrink:0}}>✕</button>
                  </div>
                ))}
              </div>
            )}
            {igPosts.length < 6 && (
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                <FInput value={igPostInput} onChange={e=>setIgPostInput(e.target.value)} placeholder="Post link: https://www.instagram.com/p/…"/>
                <div style={{display:'flex',gap:8}}>
                  <div style={{flex:1}}><FInput value={igImageInput} onChange={e=>setIgImageInput(e.target.value)} placeholder="Thumbnail image URL (optional)"/></div>
                  <Btn onClick={addIgPost} disabled={!igPostInput.trim()}>+ Add</Btn>
                </div>
              </div>
            )}
          </Card>
          <div style={{marginBottom:20}}/>

          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)'}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:500,color:'#1b4332'}}>Homepage Featured Slider</div>
              <p style={{margin:'6px 0 0',fontSize:12,color:'#a09890'}}>These slides rotate on the homepage, right below the hero. Feature a book directly, or build a custom promotional slide.</p>
            </div>
            {slides.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <div style={{fontSize:44,marginBottom:12,opacity:.2}}>🖼️</div>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No slides yet.</p>
                <Btn onClick={()=>{setEditSlideId(null);setSlideForm(EMPTY_SLIDE);setSlideImgMode('url');setView('slideEditor');}}>+ Add First Slide</Btn>
              </div>
            ) : (
              <div>
                {[...slides].sort((a,b)=>(a.order??0)-(b.order??0)).map((s,i,arr)=>(
                  <div key={s.id} style={{display:'flex',alignItems:'center',gap:16,padding:'16px 24px',borderBottom:i<arr.length-1?'1px solid rgba(27,67,50,0.05)':'none',transition:'background .15s'}}
                    onMouseEnter={e=>e.currentTarget.style.background='rgba(27,67,50,0.02)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                    <div style={{display:'flex',flexDirection:'column',gap:2,flexShrink:0}}>
                      <button onClick={()=>moveSlide(s.id,-1)} disabled={i===0} style={{width:22,height:18,border:'1px solid rgba(27,67,50,0.15)',borderRadius:5,background:'transparent',color:i===0?'#d8d3cb':'#6b6460',cursor:i===0?'default':'pointer',fontSize:10,display:'flex',alignItems:'center',justifyContent:'center'}}>▲</button>
                      <button onClick={()=>moveSlide(s.id,1)} disabled={i===arr.length-1} style={{width:22,height:18,border:'1px solid rgba(27,67,50,0.15)',borderRadius:5,background:'transparent',color:i===arr.length-1?'#d8d3cb':'#6b6460',cursor:i===arr.length-1?'default':'pointer',fontSize:10,display:'flex',alignItems:'center',justifyContent:'center'}}>▼</button>
                    </div>
                    <div style={{width:44,height:58,borderRadius:6,overflow:'hidden',flexShrink:0,background:'linear-gradient(155deg,#2d6a4f,#1b4332)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                      {(s.imageUrl || (s.mode === 'book' && books.find(b => b.slug === s.bookSlug)?.coverUrl))
                        ? <img src={s.imageUrl || books.find(b => b.slug === s.bookSlug)?.coverUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>
                        : <span style={{fontFamily:"'Noto Naskh Arabic',serif",fontSize:16,color:'#d4ab70'}}>ك</span>}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                        <span style={{fontSize:15,color:'#1a1712',fontWeight:400}}>{s.title || (s.mode==='book'?'(Book slide — no title override)':'(Untitled)')}</span>
                        <span style={{fontSize:9,color:'#a09890',background:'rgba(27,67,50,0.05)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>{s.mode==='book'?'Book':'Custom'}</span>
                        {!s.active && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,letterSpacing:.8,textTransform:'uppercase'}}>Hidden</span>}
                      </div>
                      <div style={{fontSize:12,color:'#a09890'}}>{s.mode==='book' ? `Featuring: ${s.bookSlug}` : (s.ctaUrl || 'No link set')}</div>
                    </div>
                    <div style={{display:'flex',gap:6,flexShrink:0,alignItems:'center'}}>
                      <button onClick={()=>toggleSlideActive(s.id,!s.active)} style={{padding:'5px 12px',borderRadius:20,border:`1.5px solid ${s.active?'rgba(45,106,79,0.3)':'rgba(27,67,50,0.15)'}`,background:s.active?'rgba(45,106,79,0.07)':'transparent',color:s.active?'#2d6a4f':'#6b6460',fontSize:10,cursor:'pointer',letterSpacing:.8,textTransform:'uppercase',transition:'all .2s'}}>
                        {s.active?'Live':'Hidden'}
                      </button>
                      <button onClick={()=>openEditSlide(s)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(27,67,50,0.07)';e.currentTarget.style.color='#1b4332';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                      </button>
                      <button onClick={()=>delSlide(s.id)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',color:'#6b6460',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .2s'}} onMouseEnter={e=>{e.currentTarget.style.background='rgba(180,60,60,0.07)';e.currentTarget.style.color='#b44';}} onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b6460';}}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </>
        )}

        {/* ACCESSORIES LIST */}
        {tab==='accessories' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',overflow:'hidden'}}>
            {accessories.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No accessories yet.</p>
                <Btn onClick={()=>{setEditAccId(null);setAccForm(EMPTY_ACCESSORY);setAccImgMode('url');setView('accEditor');}}>+ Add First Accessory</Btn>
              </div>
            ) : accessories.map((a,i)=>(
              <div key={a.id} style={{display:'flex',alignItems:'center',gap:16,padding:'16px 24px',borderBottom:i<accessories.length-1?'1px solid rgba(27,67,50,0.05)':'none'}}>
                <div style={{width:44,height:44,borderRadius:6,overflow:'hidden',flexShrink:0,background:'linear-gradient(155deg,#2d6a4f,#1b4332)'}}>
                  {a.coverUrl && <img src={a.coverUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:15,color:'#1a1712'}}>{a.name} {a.visible===false && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,marginLeft:6}}>HIDDEN</span>}</div>
                  <div style={{fontSize:12,color:'#a09890'}}>₹{a.price} · Stock: {a.stockCount}</div>
                </div>
                <button onClick={()=>toggleAccVisible(a.id,a.visible===false)} style={{padding:'5px 12px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:10,cursor:'pointer'}}>{a.visible!==false?'Visible':'Hidden'}</button>
                <button onClick={()=>openEditAcc(a)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer'}}>✎</button>
                <button onClick={()=>delAcc(a.id)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer'}}>✕</button>
              </div>
            ))}
          </div>
        )}

        {/* CLOTHING LIST */}
        {tab==='clothing' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',overflow:'hidden'}}>
            {clothing.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 24px'}}>
                <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:'0 0 20px'}}>No clothing yet.</p>
                <Btn onClick={()=>{setEditClothId(null);setClothForm(EMPTY_CLOTHING);setClothImgMode('url');setView('clothEditor');}}>+ Add First Item</Btn>
              </div>
            ) : clothing.map((a,i)=>(
              <div key={a.id} style={{display:'flex',alignItems:'center',gap:16,padding:'16px 24px',borderBottom:i<clothing.length-1?'1px solid rgba(27,67,50,0.05)':'none'}}>
                <div style={{width:44,height:44,borderRadius:6,overflow:'hidden',flexShrink:0,background:'linear-gradient(155deg,#2d6a4f,#1b4332)'}}>
                  {a.coverUrl && <img src={a.coverUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} loading="lazy"/>}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:15,color:'#1a1712'}}>{a.name} {a.visible===false && <span style={{fontSize:9,color:'#a09890',background:'rgba(0,0,0,0.06)',padding:'2px 8px',borderRadius:8,marginLeft:6}}>HIDDEN</span>}</div>
                  <div style={{fontSize:12,color:'#a09890'}}>₹{a.price} · Stock: {a.stockCount}</div>
                </div>
                <button onClick={()=>toggleClothVisible(a.id,a.visible===false)} style={{padding:'5px 12px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:10,cursor:'pointer'}}>{a.visible!==false?'Visible':'Hidden'}</button>
                <button onClick={()=>openEditCloth(a)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer'}}>✎</button>
                <button onClick={()=>delCloth(a.id)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer'}}>✕</button>
              </div>
            ))}
          </div>
        )}

        {/* COUPONS */}
        {tab==='coupons' && (
          <>
          <Card title="Create Coupon">
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr',gap:16,marginBottom:16}}>
              <div><Label>Code *</Label><FInput value={couponForm.code} onChange={e=>cf('code',e.target.value.toUpperCase())} placeholder="RAMADAN10"/></div>
              <div><Label>Type</Label><FSelect value={couponForm.type} onChange={e=>cf('type',e.target.value)} options={['percent','flat']}/></div>
              <div><Label>{couponForm.type==='percent'?'Percent Off *':'Amount Off (₹) *'}</Label><FInput type="number" min="0" value={couponForm.value} onChange={e=>cf('value',e.target.value)} placeholder={couponForm.type==='percent'?'10':'100'}/></div>
              <div><Label hint="Optional">Min Order (₹)</Label><FInput type="number" min="0" value={couponForm.minOrder} onChange={e=>cf('minOrder',e.target.value)}/></div>
            </div>
            <div style={{display:'flex',gap:16,alignItems:'flex-end'}}>
              <div style={{flex:1}}><Label hint="Optional">Expires</Label><FInput type="date" value={couponForm.expiresAt} onChange={e=>cf('expiresAt',e.target.value)}/></div>
              <Btn onClick={saveCoupon} disabled={loading}>{loading?'Saving…':'+ Create Coupon'}</Btn>
            </div>
          </Card>

          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',overflow:'hidden',marginTop:20}}>
            {coupons.length===0 ? (
              <div style={{textAlign:'center',padding:'40px 24px',color:'#a09890',fontSize:13}}>No coupons yet.</div>
            ) : coupons.map((c,i)=>{
              const expDate = c.expiresAt ? new Date(c.expiresAt) : null;
              const isExpired = Boolean(expDate && !isNaN(expDate.getTime()) && expDate < new Date());
              return (
                <div key={c.code} style={{display:'flex',alignItems:'center',gap:16,padding:'14px 24px',borderBottom:i<coupons.length-1?'1px solid rgba(27,67,50,0.05)':'none'}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:15,color:'#1a1712',fontWeight:600,letterSpacing:.5}}>{c.code}</div>
                    <div style={{fontSize:12,color:'#a09890'}}>
                      {c.type==='percent' ? `${c.value}% off` : `₹${c.value} off`}
                      {c.minOrder>0 && ` · Min ₹${c.minOrder}`}
                      {c.expiresAt && ` · ${isExpired ? 'Expired' : 'Expires'} ${c.expiresAt}`}
                      {` · Used ${c.usedCount||0}x`}
                    </div>
                  </div>
                  {isExpired ? (
                    <span style={{padding:'5px 12px',borderRadius:20,border:'1.5px solid rgba(220,38,38,0.3)',background:'rgba(220,38,38,0.08)',color:'#dc2626',fontSize:10,fontWeight:500}}>Expired</span>
                  ) : (
                    <button onClick={()=>toggleCouponActive(c.code,c.active===false)} style={{padding:'5px 12px',borderRadius:20,border:`1.5px solid ${c.active!==false?'rgba(45,106,79,0.3)':'rgba(27,67,50,0.15)'}`,background:c.active!==false?'rgba(45,106,79,0.07)':'transparent',color:c.active!==false?'#2d6a4f':'#6b6460',fontSize:10,cursor:'pointer'}}>{c.active!==false?'Active':'Inactive'}</button>
                  )}
                  <button onClick={()=>delCoupon(c.code)} style={{width:32,height:32,borderRadius:8,border:'1.5px solid rgba(27,67,50,0.12)',background:'transparent',cursor:'pointer'}}>✕</button>
                </div>
              );
            })}
          </div>
          </>
        )}

        {/* ORDERS LIST */}
        {tab === 'orders' && (() => {
          const pendingCount = orders.filter(o => getOrderStatus(o) === 'pending').length;
          const fulfilledCount = orders.filter(o => getOrderStatus(o) === 'fulfilled').length;
          const cancelledCount = orders.filter(o => getOrderStatus(o) === 'cancelled').length;

          const filteredOrders = orders.filter(o => {
            const st = getOrderStatus(o);
            if (orderFilter === 'pending' && st !== 'pending') return false;
            if (orderFilter === 'fulfilled' && st !== 'fulfilled') return false;
            if (orderFilter === 'cancelled' && st !== 'cancelled') return false;

            if (orderSearch.trim()) {
              const q = orderSearch.trim().toLowerCase();
              const refMatch = (o.orderRef || '').toLowerCase().includes(q);
              const nameMatch = (o.name || o.username || '').toLowerCase().includes(q);
              const phoneMatch = (o.phone || '').toLowerCase().includes(q);
              const emailMatch = (o.email || '').toLowerCase().includes(q);
              const noteMatch = (o.adminNote || '').toLowerCase().includes(q);
              const addrMatch = [o.address, o.city, o.state, o.pincode].filter(Boolean).join(' ').toLowerCase().includes(q);
              const itemsMatch = (o.items || []).some(it => (it.title || '').toLowerCase().includes(q));
              return refMatch || nameMatch || phoneMatch || emailMatch || noteMatch || addrMatch || itemsMatch;
            }
            return true;
          });

          return (
            <div style={{display:'flex',flexDirection:'column',gap:20}}>
              {/* Header & Stats Card */}
              <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:'24px 28px'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:16,marginBottom:20}}>
                  <div>
                    <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#1b4332',margin:0}}>Orders Management</h2>
                    <p style={{fontSize:12,color:'#a09890',margin:'4px 0 0'}}>
                      Orders recorded automatically via WhatsApp — filter by status, change fulfillment, and manage order notes.
                    </p>
                  </div>
                  <button onClick={()=>loadOrders()} style={{padding:'8px 18px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#1b4332',fontSize:12,cursor:'pointer',letterSpacing:.5,fontWeight:500,display:'flex',alignItems:'center',gap:6}}>
                    ↻ Refresh
                  </button>
                </div>

                {/* Stats overview */}
                <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))',gap:12,marginBottom:20}}>
                  <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                    <div style={{fontSize:11,color:'#8c827a',textTransform:'uppercase',letterSpacing:.5}}>Total Orders</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#1b4332',marginTop:2}}>{orders.length}</div>
                  </div>
                  <div style={{background:pendingCount>0?'rgba(245,158,11,0.08)':'#faf9f5',borderRadius:12,border:pendingCount>0?'1px solid rgba(245,158,11,0.3)':'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                    <div style={{fontSize:11,color:pendingCount>0?'#b45309':'#8c827a',textTransform:'uppercase',letterSpacing:.5}}>⏳ Pending</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:pendingCount>0?'#b45309':'#1b4332',marginTop:2}}>{pendingCount}</div>
                  </div>
                  <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                    <div style={{fontSize:11,color:'#15803d',textTransform:'uppercase',letterSpacing:.5}}>✓ Fulfilled</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#15803d',marginTop:2}}>{fulfilledCount}</div>
                  </div>
                  <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                    <div style={{fontSize:11,color:'#b91c1c',textTransform:'uppercase',letterSpacing:.5}}>✕ Cancelled</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#b91c1c',marginTop:2}}>{cancelledCount}</div>
                  </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12,borderTop:'1px solid rgba(27,67,50,0.07)',paddingTop:18}}>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
                    {[
                      { id: 'all', label: `All (${orders.length})` },
                      { id: 'pending', label: `Pending (${pendingCount})`, highlight: pendingCount > 0 },
                      { id: 'fulfilled', label: `Fulfilled (${fulfilledCount})` },
                      { id: 'cancelled', label: `Cancelled (${cancelledCount})` },
                    ].map(flt => (
                      <button
                        key={flt.id}
                        onClick={() => setOrderFilter(flt.id)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: 20,
                          border: orderFilter === flt.id ? '1px solid #1b4332' : '1px solid rgba(27,67,50,0.12)',
                          background: orderFilter === flt.id ? '#1b4332' : flt.highlight ? 'rgba(245,158,11,0.1)' : 'transparent',
                          color: orderFilter === flt.id ? '#fff' : flt.highlight ? '#b45309' : '#4a453f',
                          fontSize: 11.5,
                          fontWeight: orderFilter === flt.id ? 600 : 400,
                          cursor: 'pointer',
                          transition: 'all .15s',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>

                  <div style={{position:'relative',minWidth:240,flex:1,maxWidth:380}}>
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={e => setOrderSearch(e.target.value)}
                      placeholder="Search order ref, customer, phone, item, note…"
                      style={{
                        width:'100%',
                        padding:'8px 30px 8px 12px',
                        borderRadius:20,
                        border:'1px solid rgba(27,67,50,0.15)',
                        background:'#faf9f5',
                        fontSize:12,
                        color:'#1a1712',
                        outline:'none',
                        boxSizing:'border-box',
                        fontFamily:"'DM Sans',sans-serif"
                      }}
                    />
                    {orderSearch && (
                      <button
                        onClick={() => setOrderSearch('')}
                        style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',fontSize:12,color:'#8c827a'}}
                      >✕</button>
                    )}
                  </div>
                </div>
              </div>

              {/* Orders List Card */}
              <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
                {orders.length === 0 ? (
                  <div style={{textAlign:'center',padding:'60px 24px'}}>
                    <div style={{fontSize:44,marginBottom:12,opacity:.2}}>🧾</div>
                    <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:0}}>No orders logged yet.</p>
                    <p style={{fontSize:12,color:'#a09890',marginTop:8}}>Orders are recorded automatically when a customer sends their cart via WhatsApp.</p>
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div style={{textAlign:'center',padding:'50px 24px'}}>
                    <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,color:'#6b6460',margin:0}}>No orders match the selected filter/search.</p>
                    <button onClick={()=>{setOrderFilter('all');setOrderSearch('');}} style={{marginTop:12,padding:'6px 14px',borderRadius:20,border:'1px solid rgba(27,67,50,0.2)',background:'transparent',color:'#1b4332',fontSize:11,cursor:'pointer'}}>
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div>
                    {filteredOrders.map((o, i) => {
                      const st = getOrderStatus(o);
                      const isEditingThisNote = editingNoteRef === o.orderRef;

                      const statusColors = {
                        pending: {
                          bg: 'rgba(245,158,11,0.09)',
                          border: 'rgba(245,158,11,0.3)',
                          text: '#b45309'
                        },
                        fulfilled: {
                          bg: 'rgba(45,106,79,0.08)',
                          border: 'rgba(45,106,79,0.3)',
                          text: '#2d6a4f'
                        },
                        cancelled: {
                          bg: 'rgba(220,38,38,0.08)',
                          border: 'rgba(220,38,38,0.3)',
                          text: '#b91c1c'
                        }
                      }[st] || { bg: 'transparent', border: '#ddd', text: '#666' };

                      return (
                        <div key={o.orderRef} style={{padding:'20px 24px',borderBottom:i<filteredOrders.length-1?'1px solid rgba(27,67,50,0.06)':'none'}}>
                          {/* Order header row */}
                          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:10,flexWrap:'wrap'}}>
                            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
                              <span style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332'}}>{o.orderRef}</span>
                              {o.username && <span style={{fontSize:11,color:'#2d6a4f',background:'rgba(45,106,79,0.08)',padding:'2px 8px',borderRadius:8,fontWeight:500}}>👤 {o.username}</span>}
                              {o.name && <span style={{fontSize:11,color:'#6b6460',background:'#f3f1ea',padding:'2px 8px',borderRadius:8}}>🪪 {o.name}</span>}
                              {o.phone && <span style={{fontSize:11,color:'#6b6460',background:'#f3f1ea',padding:'2px 8px',borderRadius:8}}>📞 {o.phone}</span>}
                              {o.email && <span style={{fontSize:11,color:'#6b6460',background:'#f3f1ea',padding:'2px 8px',borderRadius:8}}>✉️ {o.email}</span>}
                              {o.pincode && <span style={{fontSize:10,color:'#1b4332',background:'rgba(27,67,50,0.08)',padding:'2px 8px',borderRadius:8,fontWeight:500}}>📍 {o.pincode}</span>}
                              <span style={{fontSize:11,color:'#a09890'}}>{new Date(o.createdAt).toLocaleString('en-IN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>
                            </div>

                            {/* Total & Status Dropdown & Delete */}
                            <div style={{display:'flex',alignItems:'center',gap:10}}>
                              <span style={{fontSize:15,fontWeight:600,color:'#1b4332'}}>
                                {o.total > 0 ? `₹${Number(o.total).toLocaleString('en-IN')}` : ''}
                              </span>

                              {/* Status Dropdown */}
                              <select
                                value={st}
                                onChange={e => updateOrderStatus(o.orderRef, e.target.value)}
                                style={{
                                  padding: '5px 12px',
                                  borderRadius: 20,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  outline: 'none',
                                  border: `1.5px solid ${statusColors.border}`,
                                  background: statusColors.bg,
                                  color: statusColors.text,
                                  fontFamily: "'DM Sans',sans-serif",
                                  letterSpacing: .3,
                                  transition: 'all .15s'
                                }}
                              >
                                <option value="pending" style={{background:'#fff',color:'#b45309'}}>⏳ Pending</option>
                                <option value="fulfilled" style={{background:'#fff',color:'#2d6a4f'}}>✓ Fulfilled</option>
                                <option value="cancelled" style={{background:'#fff',color:'#b91c1c'}}>✕ Cancelled</option>
                              </select>

                              {/* Delete button */}
                              <button
                                onClick={()=>delOrder(o.orderRef)}
                                title="Delete order record"
                                style={{
                                  width:30,
                                  height:30,
                                  borderRadius:8,
                                  border:'1.5px solid rgba(27,67,50,0.12)',
                                  background:'transparent',
                                  color:'#8c827a',
                                  display:'flex',
                                  alignItems:'center',
                                  justifyContent:'center',
                                  cursor:'pointer',
                                  transition:'all .15s'
                                }}
                                onMouseEnter={e => { e.currentTarget.style.color = '#dc2626'; e.currentTarget.style.borderColor = 'rgba(220,38,38,0.3)'; }}
                                onMouseLeave={e => { e.currentTarget.style.color = '#8c827a'; e.currentTarget.style.borderColor = 'rgba(27,67,50,0.12)'; }}
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                              </button>
                            </div>
                          </div>

                          {/* Delivery address & coupon info */}
                          {(o.address || o.city || o.state || o.country) && (
                            <div style={{fontSize:11.5,color:'#5a534e',background:'rgba(27,67,50,0.03)',border:'1px solid rgba(27,67,50,0.07)',borderRadius:8,padding:'7px 12px',marginBottom:8,lineHeight:1.6}}>
                              📦 {[o.address, o.city, o.state, o.pincode, o.country].filter(Boolean).join(', ')}
                              {o.coupon && <span style={{marginLeft:10,color:'#2d6a4f',fontWeight:600}}>🏷 {o.coupon.code} (−₹{o.coupon.discount})</span>}
                            </div>
                          )}

                          {/* Items list */}
                          <div style={{fontSize:12.5,color:'#6b6460',lineHeight:1.7,marginBottom:6}}>
                            {(o.items||[]).map((it,idx)=>(
                              <span key={idx}>
                                {(it.type==='ebook'||it.itemType==='ebook') && (
                                  <span style={{display:'inline-block',fontSize:9,fontWeight:700,letterSpacing:.8,textTransform:'uppercase',color:'#1b4332',background:'rgba(27,67,50,0.1)',border:'1px solid rgba(27,67,50,0.2)',borderRadius:5,padding:'1px 5px',marginRight:4,verticalAlign:'middle'}}>E-Book</span>
                                )}
                                <strong style={{color:'#2a2520'}}>{it.title}</strong>
                                {it.qty>1 ? <span style={{color:'#b8965a',fontWeight:600}}>{` × ${it.qty}`}</span> : ''}
                                {idx < (o.items.length-1) ? ', ' : ''}
                              </span>
                            ))}
                          </div>

                          {/* ADMIN NOTE SECTION */}
                          <div style={{marginTop:8}}>
                            {isEditingThisNote ? (
                              <div style={{background:'#faf9f5',border:'1px solid rgba(27,67,50,0.15)',borderRadius:10,padding:'10px 14px',display:'flex',flexDirection:'column',gap:8}}>
                                <div style={{fontSize:11,fontWeight:600,color:'#1b4332',display:'flex',alignItems:'center',gap:6}}>
                                  <span>📝</span> Admin Note for {o.orderRef}:
                                </div>
                                <textarea
                                  value={noteInput}
                                  onChange={e => setNoteInput(e.target.value)}
                                  placeholder="Write a note (e.g., reason for cancellation, customer asked via WhatsApp, courier tracking ID)..."
                                  rows={2}
                                  style={{
                                    width:'100%',
                                    padding:'8px 10px',
                                    borderRadius:8,
                                    border:'1px solid rgba(27,67,50,0.15)',
                                    fontSize:12,
                                    color:'#1a1712',
                                    fontFamily:"'DM Sans',sans-serif",
                                    outline:'none',
                                    boxSizing:'border-box',
                                    resize:'vertical'
                                  }}
                                  autoFocus
                                />
                                <div style={{display:'flex',alignItems:'center',gap:8,justifyContent:'flex-end'}}>
                                  <button
                                    onClick={() => { setEditingNoteRef(null); setNoteInput(''); }}
                                    style={{padding:'5px 12px',borderRadius:16,border:'1px solid rgba(27,67,50,0.2)',background:'transparent',color:'#6b6460',fontSize:11,cursor:'pointer'}}
                                  >
                                    Cancel
                                  </button>
                                  {o.adminNote && (
                                    <button
                                      onClick={() => saveOrderNote(o.orderRef, '')}
                                      style={{padding:'5px 12px',borderRadius:16,border:'1px solid rgba(220,38,38,0.25)',background:'rgba(220,38,38,0.06)',color:'#dc2626',fontSize:11,cursor:'pointer'}}
                                    >
                                      Remove Note
                                    </button>
                                  )}
                                  <button
                                    onClick={() => saveOrderNote(o.orderRef, noteInput)}
                                    style={{padding:'5px 14px',borderRadius:16,border:'none',background:'#1b4332',color:'#fff',fontSize:11,fontWeight:500,cursor:'pointer'}}
                                  >
                                    Save Note
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                {o.adminNote ? (
                                  <div style={{
                                    display:'flex',
                                    alignItems:'flex-start',
                                    justifyContent:'space-between',
                                    gap:12,
                                    background:'rgba(184,150,90,0.07)',
                                    border:'1px solid rgba(184,150,90,0.22)',
                                    borderRadius:8,
                                    padding:'8px 12px'
                                  }}>
                                    <div style={{fontSize:12,color:'#3a3530',lineHeight:1.6}}>
                                      <span style={{fontWeight:600,color:'#1b4332',marginRight:6}}>📝 Note:</span>
                                      <span style={{whiteSpace:'pre-wrap'}}>{o.adminNote}</span>
                                    </div>
                                    <button
                                      onClick={() => { setEditingNoteRef(o.orderRef); setNoteInput(o.adminNote); }}
                                      style={{
                                        background:'transparent',
                                        border:'none',
                                        color:'#b8965a',
                                        fontSize:11,
                                        fontWeight:600,
                                        cursor:'pointer',
                                        flexShrink:0,
                                        padding:'2px 6px',
                                        textDecoration:'underline'
                                      }}
                                    >
                                      Edit Note
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => { setEditingNoteRef(o.orderRef); setNoteInput(''); }}
                                    style={{
                                      background:'transparent',
                                      border:'1px dashed rgba(27,67,50,0.2)',
                                      borderRadius:14,
                                      padding:'4px 12px',
                                      fontSize:11,
                                      color:'#6b6460',
                                      cursor:'pointer',
                                      display:'inline-flex',
                                      alignItems:'center',
                                      gap:4,
                                      transition:'all .15s'
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#1b4332'; e.currentTarget.style.color = '#1b4332'; }}
                                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(27,67,50,0.2)'; e.currentTarget.style.color = '#6b6460'; }}
                                  >
                                    <span>+</span> Add Note
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* REVIEWS MANAGEMENT */}
        {tab === 'reviews' && (
          <div style={{display:'flex',flexDirection:'column',gap:20}}>
            {/* Header & Stats Card */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:'24px 28px'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:16,marginBottom:20}}>
                <div>
                  <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#1b4332',margin:0}}>Reviews Management</h2>
                  <p style={{fontSize:12,color:'#a09890',margin:'4px 0 0'}}>
                    All customer reviews across books, accessories, and clothing — auto-approved from registered users, verified guest reviews, and rejected submissions.
                  </p>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:10}}>
                  <button onClick={()=>loadReviews()} style={{padding:'8px 18px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#1b4332',fontSize:12,cursor:'pointer',letterSpacing:.5,fontWeight:500,display:'flex',alignItems:'center',gap:6}}>
                    ↻ Refresh
                  </button>
                </div>
              </div>

              {/* Stats overview */}
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))',gap:12,marginBottom:20}}>
                <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                  <div style={{fontSize:11,color:'#8c827a',textTransform:'uppercase',letterSpacing:.5}}>Total Reviews</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#1b4332',marginTop:2}}>{reviews.length}</div>
                </div>
                <div style={{background:pendingReviews.length>0?'rgba(245,158,11,0.08)':'#faf9f5',borderRadius:12,border:pendingReviews.length>0?'1px solid rgba(245,158,11,0.3)':'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                  <div style={{fontSize:11,color:pendingReviews.length>0?'#b45309':'#8c827a',textTransform:'uppercase',letterSpacing:.5}}>⏳ Pending</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:pendingReviews.length>0?'#b45309':'#1b4332',marginTop:2}}>{pendingReviews.length}</div>
                </div>
                <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                  <div style={{fontSize:11,color:'#15803d',textTransform:'uppercase',letterSpacing:.5}}>✓ Auto-Approved</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#15803d',marginTop:2}}>
                    {reviews.filter(r => (Boolean(r.userId) || r.autoApproved || r.isAutoApproved) && r.status === 'approved').length}
                  </div>
                </div>
                <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                  <div style={{fontSize:11,color:'#0f766e',textTransform:'uppercase',letterSpacing:.5}}>✓ Manually Approved</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#0f766e',marginTop:2}}>
                    {reviews.filter(r => (!r.userId && !r.autoApproved && !r.isAutoApproved) && r.status === 'approved').length}
                  </div>
                </div>
                <div style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'12px 16px'}}>
                  <div style={{fontSize:11,color:'#b91c1c',textTransform:'uppercase',letterSpacing:.5}}>✕ Rejected</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:600,color:'#b91c1c',marginTop:2}}>
                    {reviews.filter(r => r.status === 'rejected').length}
                  </div>
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12,borderTop:'1px solid rgba(27,67,50,0.07)',paddingTop:18}}>
                <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
                  {[
                    { id: 'all', label: `All (${reviews.length})` },
                    { id: 'pending', label: `Pending (${pendingReviews.length})`, highlight: pendingReviews.length > 0 },
                    { id: 'auto_approved', label: `Auto-Approved (${reviews.filter(r => (Boolean(r.userId) || r.autoApproved || r.isAutoApproved) && r.status === 'approved').length})` },
                    { id: 'approved', label: `Manually Approved (${reviews.filter(r => (!r.userId && !r.autoApproved && !r.isAutoApproved) && r.status === 'approved').length})` },
                    { id: 'rejected', label: `Rejected (${reviews.filter(r => r.status === 'rejected').length})` },
                  ].map(flt => (
                    <button
                      key={flt.id}
                      onClick={() => setReviewFilter(flt.id)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 20,
                        border: reviewFilter === flt.id ? '1px solid #1b4332' : '1px solid rgba(27,67,50,0.12)',
                        background: reviewFilter === flt.id ? '#1b4332' : flt.highlight ? 'rgba(245,158,11,0.1)' : 'transparent',
                        color: reviewFilter === flt.id ? '#fff' : flt.highlight ? '#b45309' : '#4a453f',
                        fontSize: 11.5,
                        fontWeight: reviewFilter === flt.id ? 600 : 400,
                        cursor: 'pointer',
                        transition: 'all .15s',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      {flt.label}
                    </button>
                  ))}
                </div>

                <div style={{position:'relative',minWidth:240,flex:1,maxWidth:380}}>
                  <input
                    type="text"
                    value={reviewSearch}
                    onChange={e => setReviewSearch(e.target.value)}
                    placeholder="Search reviewer, item, or text…"
                    style={{
                      width:'100%',
                      padding:'8px 30px 8px 12px',
                      borderRadius:20,
                      border:'1px solid rgba(27,67,50,0.15)',
                      background:'#faf9f5',
                      fontSize:12,
                      color:'#1a1712',
                      outline:'none',
                      boxSizing:'border-box',
                      fontFamily:"'DM Sans',sans-serif"
                    }}
                  />
                  {reviewSearch && (
                    <button
                      onClick={() => setReviewSearch('')}
                      style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',fontSize:12,color:'#8c827a'}}
                    >✕</button>
                  )}
                </div>
              </div>
            </div>

            {/* Reviews List Card */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
              {reviewsLoading ? (
                <div style={{textAlign:'center',padding:'60px 24px',color:'#a09890',fontSize:13}}>Loading reviews…</div>
              ) : reviews.length === 0 ? (
                <div style={{textAlign:'center',padding:'60px 24px'}}>
                  <div style={{fontSize:44,marginBottom:12,opacity:.2}}>★</div>
                  <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:0}}>No reviews found.</p>
                  <p style={{fontSize:12,color:'#a09890',marginTop:8}}>Customer reviews will appear here once submitted.</p>
                </div>
              ) : (() => {
                const list = reviews.filter(rv => {
                  const isAuto = (Boolean(rv.userId) || rv.autoApproved || rv.isAutoApproved) && rv.status === 'approved';
                  const isManualApproved = (!rv.userId && !rv.autoApproved && !rv.isAutoApproved) && rv.status === 'approved';
                  const isPending = rv.status === 'pending';
                  const isRejected = rv.status === 'rejected';

                  if (reviewFilter === 'pending' && !isPending) return false;
                  if (reviewFilter === 'auto_approved' && !isAuto) return false;
                  if (reviewFilter === 'approved' && !isManualApproved) return false;
                  if (reviewFilter === 'rejected' && !isRejected) return false;

                  if (reviewSearch.trim()) {
                    const q = reviewSearch.trim().toLowerCase();
                    const itemDetails = getItemDetails(rv.itemId, rv.itemType);
                    const textMatch = (rv.review || '').toLowerCase().includes(q);
                    const nameMatch = (rv.reviewerName || '').toLowerCase().includes(q);
                    const itemMatch = (itemDetails.title || '').toLowerCase().includes(q) || (rv.itemId || '').toLowerCase().includes(q);
                    return textMatch || nameMatch || itemMatch;
                  }
                  return true;
                });

                if (list.length === 0) {
                  return (
                    <div style={{textAlign:'center',padding:'50px 24px'}}>
                      <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,color:'#6b6460',margin:0}}>No reviews match the selected filter/search.</p>
                      <button onClick={()=>{setReviewFilter('all');setReviewSearch('');}} style={{marginTop:12,padding:'6px 14px',borderRadius:20,border:'1px solid rgba(27,67,50,0.2)',background:'transparent',color:'#1b4332',fontSize:11,cursor:'pointer'}}>
                        Clear Filters
                      </button>
                    </div>
                  );
                }

                return (
                  <div>
                    {list.map((rv, i) => {
                      const itemDetails = getItemDetails(rv.itemId, rv.itemType);
                      const isAutoApproved = (Boolean(rv.userId) || rv.autoApproved || rv.isAutoApproved) && rv.status === 'approved';
                      const isManuallyApproved = (!rv.userId && !rv.autoApproved && !rv.isAutoApproved) && rv.status === 'approved';
                      const isPending = rv.status === 'pending';
                      const isRejected = rv.status === 'rejected';

                      return (
                        <div key={rv.id} style={{padding:'22px 28px',borderBottom:i<list.length-1?'1px solid rgba(27,67,50,0.06)':'none'}}>
                          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
                            <div style={{flex:1,minWidth:280}}>
                              {/* Reviewer line & Badges */}
                              <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10,flexWrap:'wrap'}}>
                                <div style={{width:34,height:34,borderRadius:'50%',background:'rgba(27,67,50,0.08)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:600,color:'#1b4332',flexShrink:0}}>
                                  {(rv.reviewerName||'?')[0].toUpperCase()}
                                </div>
                                <span style={{fontWeight:600,fontSize:14,color:'#1a1712'}}>{rv.reviewerName}</span>

                                {/* Status / Origin Badge */}
                                {isAutoApproved && (
                                  <span style={{fontSize:11,fontWeight:500,color:'#15803d',background:'rgba(22,163,74,0.08)',border:'1px solid rgba(22,163,74,0.25)',padding:'3px 10px',borderRadius:16,display:'inline-flex',alignItems:'center',gap:4}}>
                                    ✓ Auto-Approved (User)
                                  </span>
                                )}
                                {isManuallyApproved && (
                                  <span style={{fontSize:11,fontWeight:500,color:'#0f766e',background:'rgba(15,118,110,0.08)',border:'1px solid rgba(15,118,110,0.25)',padding:'3px 10px',borderRadius:16,display:'inline-flex',alignItems:'center',gap:4}}>
                                    ✓ Approved (Guest)
                                  </span>
                                )}
                                {isPending && (
                                  <span style={{fontSize:11,fontWeight:600,color:'#b45309',background:'rgba(245,158,11,0.12)',border:'1px solid rgba(245,158,11,0.3)',padding:'3px 10px',borderRadius:16,display:'inline-flex',alignItems:'center',gap:4}}>
                                    ⏳ Pending Verification
                                  </span>
                                )}
                                {isRejected && (
                                  <span style={{fontSize:11,fontWeight:500,color:'#b91c1c',background:'rgba(220,38,38,0.08)',border:'1px solid rgba(220,38,38,0.25)',padding:'3px 10px',borderRadius:16,display:'inline-flex',alignItems:'center',gap:4}}>
                                    ✕ Rejected
                                  </span>
                                )}

                                {/* Stars */}
                                <span style={{display:'inline-flex',gap:2,marginLeft:4}}>
                                  {[1,2,3,4,5].map(s=>(
                                    <span key={s} style={{fontSize:13,color:s<=rv.rating?'#b8965a':'rgba(184,150,90,0.25)',lineHeight:1}}>★</span>
                                  ))}
                                </span>

                                {rv.purchaseDate && (
                                  <span style={{fontSize:11,color:'#8c827a',background:'rgba(27,67,50,0.04)',padding:'2px 8px',borderRadius:8}}>
                                    Purchased: {rv.purchaseDate}
                                  </span>
                                )}
                                <span style={{fontSize:11,color:'#a09890',marginLeft:'auto'}}>
                                  {new Date(rv.createdAt).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'})}
                                </span>
                              </div>

                              {/* Item info pill with link */}
                              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12,flexWrap:'wrap'}}>
                                <div style={{fontSize:11.5,color:'#1b4332',background:'rgba(27,67,50,0.06)',border:'1px solid rgba(27,67,50,0.12)',display:'inline-flex',alignItems:'center',gap:6,padding:'3px 12px',borderRadius:12,fontWeight:500}}>
                                  <span>{itemDetails.icon}</span>
                                  <span>{itemDetails.type}: <strong>{itemDetails.title}</strong></span>
                                </div>
                                {itemDetails.url !== '#' && (
                                  <a
                                    href={itemDetails.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{fontSize:11,color:'#b8965a',textDecoration:'none',fontWeight:500,display:'inline-flex',alignItems:'center',gap:2}}
                                    onMouseEnter={e=>e.currentTarget.style.textDecoration='underline'}
                                    onMouseLeave={e=>e.currentTarget.style.textDecoration='none'}
                                  >
                                    View Item ↗
                                  </a>
                                )}
                              </div>

                              {/* Review text */}
                              <div style={{background:'rgba(27,67,50,0.02)',borderLeft:'3px solid rgba(27,67,50,0.2)',padding:'10px 14px',borderRadius:'0 8px 8px 0'}}>
                                <p style={{fontSize:13.5,color:'#3a3530',lineHeight:1.65,margin:0,fontWeight:300,whiteSpace:'pre-line'}}>{rv.review}</p>
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div style={{display:'flex',gap:8,alignItems:'center',flexShrink:0,marginTop:4}}>
                              {isPending && (
                                <>
                                  <button
                                    onClick={()=>reviewAction(rv.id,rv.itemId,'approve')}
                                    style={{padding:'7px 16px',borderRadius:20,border:'1.5px solid rgba(45,106,79,0.3)',background:'rgba(45,106,79,0.07)',color:'#2d6a4f',fontSize:11,cursor:'pointer',fontWeight:500,letterSpacing:.5,textTransform:'uppercase'}}
                                    title="Approve review and make it public"
                                  >
                                    ✓ Approve
                                  </button>
                                  <button
                                    onClick={()=>reviewAction(rv.id,rv.itemId,'reject')}
                                    style={{padding:'7px 16px',borderRadius:20,border:'1.5px solid rgba(180,60,60,0.25)',background:'transparent',color:'#b44',fontSize:11,cursor:'pointer',letterSpacing:.5,textTransform:'uppercase'}}
                                    title="Reject review"
                                  >
                                    ✕ Reject
                                  </button>
                                </>
                              )}
                              {rv.status === 'approved' && (
                                <button
                                  onClick={()=>reviewAction(rv.id,rv.itemId,'reject')}
                                  style={{padding:'7px 14px',borderRadius:20,border:'1px solid rgba(180,60,60,0.25)',background:'transparent',color:'#b44',fontSize:11,cursor:'pointer',letterSpacing:.3}}
                                  title="Revoke approval and mark as rejected"
                                >
                                  ✕ Reject
                                </button>
                              )}
                              {isRejected && (
                                <button
                                  onClick={()=>reviewAction(rv.id,rv.itemId,'approve')}
                                  style={{padding:'7px 14px',borderRadius:20,border:'1.5px solid rgba(45,106,79,0.3)',background:'rgba(45,106,79,0.07)',color:'#2d6a4f',fontSize:11,cursor:'pointer',fontWeight:500,letterSpacing:.3}}
                                  title="Re-approve review"
                                >
                                  ✓ Approve
                                </button>
                              )}
                              {/* DELETE button on every review */}
                              <button
                                onClick={()=>deleteReview(rv.id,rv.itemId)}
                                style={{padding:'7px 14px',borderRadius:20,border:'1px solid rgba(180,60,60,0.2)',background:'rgba(220,38,38,0.04)',color:'#dc2626',fontSize:11,cursor:'pointer',letterSpacing:.3,display:'flex',alignItems:'center',gap:4}}
                                title="Permanently delete this review"
                              >
                                🗑 Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* CATEGORIES LIST & EDIT */}
        {tab === 'categories' && (
          <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden',padding:28}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20,flexWrap:'wrap',gap:12}}>
              <div>
                <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:600,color:'#1b4332',margin:0}}>Categories</h2>
                <p style={{fontSize:12,color:'#a09890',margin:'4px 0 0'}}>Add, rename, delete, or drag / use ▲▼ arrows to reorder categories. Order reflects in Books dropdown &amp; filters.</p>
              </div>
              {catReorderSaving && <span style={{fontSize:12,color:'#2d6a4f',fontWeight:500}}>Saving order…</span>}
            </div>

            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              {taxonomy.categories.map((cat, i) => {
                const isEditing = editingCategory === cat;
                const bookCount = books.filter(b => getBookCategories(b).includes(cat)).length;

                if (isEditing) {
                  return (
                    <div key={cat} style={{display:'flex',alignItems:'center',gap:8,padding:'10px 14px',background:'rgba(27,67,50,0.04)',borderRadius:10,border:'1.5px solid #1b4332'}}>
                      <input
                        type="text"
                        value={categoryInput}
                        onChange={e => setCategoryInput(e.target.value)}
                        placeholder="Category name"
                        autoFocus
                        style={{flex:1,padding:'8px 12px',background:'#fff',border:'1px solid rgba(27,67,50,0.2)',borderRadius:8,fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none'}}
                        onKeyDown={e => {
                          if (e.key === 'Enter') renameCategory(cat, categoryInput);
                          if (e.key === 'Escape') setEditingCategory(null);
                        }}
                      />
                      <Btn small disabled={categorySaving || !categoryInput.trim() || categoryInput.trim() === cat} onClick={() => renameCategory(cat, categoryInput)}>
                        {categorySaving ? 'Saving…' : 'Save'}
                      </Btn>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        style={{padding:'8px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:11,cursor:'pointer'}}>
                        Cancel
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={cat}
                    draggable={!editingCategory}
                    onDragStart={() => setCatDragIdx(i)}
                    onDragOver={e => e.preventDefault()}
                    onDrop={() => catDragDrop(i)}
                    style={{
                      display:'flex',
                      alignItems:'center',
                      justifyContent:'space-between',
                      padding:'12px 16px',
                      background: catDragIdx === i ? 'rgba(27,67,50,0.06)' : '#faf9f5',
                      borderRadius:12,
                      border:'1px solid rgba(27,67,50,0.08)',
                      cursor: editingCategory ? 'default' : 'grab',
                      transition: 'background .15s'
                    }}>
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                      <span style={{color:'#c0b8b0',fontSize:15,flexShrink:0,userSelect:'none'}}>⠿</span>
                      <span style={{fontSize:11,color:'#a09890',width:18,flexShrink:0,fontWeight:600}}>{i+1}</span>
                      <div style={{display:'flex',flexDirection:'column',gap:2,marginRight:4}}>
                        <button
                          type="button"
                          disabled={i === 0 || catReorderSaving}
                          onClick={() => moveCategory(i, i - 1)}
                          title="Move up"
                          style={{
                            padding:0,
                            lineHeight:1,
                            border:'none',
                            background:'transparent',
                            cursor: (i === 0 || catReorderSaving) ? 'default' : 'pointer',
                            color: (i === 0 || catReorderSaving) ? '#ddd' : '#1b4332',
                            fontSize:11
                          }}>▲</button>
                        <button
                          type="button"
                          disabled={i === taxonomy.categories.length - 1 || catReorderSaving}
                          onClick={() => moveCategory(i, i + 1)}
                          title="Move down"
                          style={{
                            padding:0,
                            lineHeight:1,
                            border:'none',
                            background:'transparent',
                            cursor: (i === taxonomy.categories.length - 1 || catReorderSaving) ? 'default' : 'pointer',
                            color: (i === taxonomy.categories.length - 1 || catReorderSaving) ? '#ddd' : '#1b4332',
                            fontSize:11
                          }}>▼</button>
                      </div>
                      <span style={{fontSize:14,fontWeight:500,color:'#1a1712'}}>{cat}</span>
                      <span style={{fontSize:11,color:'#a09890',background:'rgba(27,67,50,0.06)',padding:'2px 8px',borderRadius:10}}>
                        {bookCount} {bookCount === 1 ? 'book' : 'books'}
                      </span>
                    </div>
                    <div style={{display:'flex',gap:8}}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat);
                          setCategoryInput(cat);
                        }}
                        style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.18)',background:'transparent',color:'#1b4332',fontSize:11,cursor:'pointer',fontWeight:500}}>
                        ✎ Edit Name
                      </button>
                      <button
                        type="button"
                        disabled={categorySaving || taxonomy.categories.length <= 1}
                        onClick={() => deleteCategory(cat, bookCount)}
                        title={taxonomy.categories.length <= 1 ? 'At least one category must remain' : undefined}
                        style={{padding:'6px 14px',borderRadius:20,border:'1.5px solid rgba(178,34,34,0.25)',background:'transparent',color:taxonomy.categories.length <= 1 ? '#c9a0a0' : '#b22222',fontSize:11,cursor:taxonomy.categories.length <= 1 ? 'not-allowed' : 'pointer',fontWeight:500}}>
                        🗑 Delete
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Inline Add Category form */}
              {addingCategory ? (
                <div style={{display:'flex',alignItems:'center',gap:8,padding:'10px 14px',background:'rgba(27,67,50,0.04)',borderRadius:10,border:'1.5px dashed #1b4332',marginTop:4}}>
                  <input
                    type="text"
                    value={newCategoryInput}
                    onChange={e => setNewCategoryInput(e.target.value)}
                    placeholder="New category name"
                    autoFocus
                    style={{flex:1,padding:'8px 12px',background:'#fff',border:'1px solid rgba(27,67,50,0.2)',borderRadius:8,fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:'none'}}
                    onKeyDown={e => {
                      if (e.key === 'Enter') addCategory(newCategoryInput);
                      if (e.key === 'Escape') { setAddingCategory(false); setNewCategoryInput(''); }
                    }}
                  />
                  <Btn small disabled={categorySaving || !newCategoryInput.trim()} onClick={() => addCategory(newCategoryInput)}>
                    {categorySaving ? 'Saving…' : 'Add'}
                  </Btn>
                  <button
                    type="button"
                    onClick={() => { setAddingCategory(false); setNewCategoryInput(''); }}
                    style={{padding:'8px 14px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#6b6460',fontSize:11,cursor:'pointer'}}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { setAddingCategory(true); setNewCategoryInput(''); }}
                  style={{marginTop:4,padding:'10px 18px',borderRadius:20,border:'1.5px dashed rgba(27,67,50,0.25)',background:'transparent',color:'#2d6a4f',fontSize:12,cursor:'pointer',textAlign:'left',fontFamily:"'DM Sans',sans-serif"}}>
                  + Add new category
                </button>
              )}
            </div>
          </div>
        )}


        {/* CUSTOMERS & INTERESTS */}
        {tab === 'users' && (
          <div style={{display:'flex',flexDirection:'column',gap:24}}>
            {/* Category Demand Card */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:28}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:16,flexWrap:'wrap',gap:12}}>
                <div>
                  <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:600,color:'#1b4332',margin:0}}>Book Category Demand &amp; Interests</h2>
                  <p style={{fontSize:12,color:'#a09890',margin:'4px 0 0'}}>Real-time count of registered readers interested in each book category.</p>
                </div>
                <button onClick={()=>loadUsers()} style={{padding:'7px 16px',borderRadius:20,border:'1.5px solid rgba(27,67,50,0.15)',background:'transparent',color:'#1b4332',fontSize:11,cursor:'pointer',letterSpacing:.5,textTransform:'uppercase'}}>Refresh</button>
              </div>

              {categoryDemand.length === 0 ? (
                <div style={{textAlign:'center',padding:'24px 0',color:'#a09890',fontSize:13}}>No category interests selected by users yet.</div>
              ) : (
                <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))',gap:12}}>
                  {categoryDemand.map(({ category, count }) => (
                    <div key={category} style={{background:'#faf9f5',borderRadius:12,border:'1px solid rgba(27,67,50,0.08)',padding:'14px 16px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                      <span style={{fontSize:14,fontWeight:500,color:'#1a1712'}}>{category}</span>
                      <span style={{fontSize:12,fontWeight:600,color:'#2d6a4f',background:'rgba(45,106,79,0.1)',padding:'3px 10px',borderRadius:12}}>
                        {count} reader{count !== 1 ? 's' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Registered Users List */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
              <div style={{padding:'20px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <div>
                  <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:500,color:'#1b4332',margin:0}}>Registered Customers ({users.length})</h2>
                  <p style={{fontSize:12,color:'#a09890',margin:'2px 0 0'}}>User profiles, phone numbers, and categories they follow.</p>
                </div>
              </div>

              {users.length === 0 ? (
                <div style={{textAlign:'center',padding:'60px 24px'}}>
                  <div style={{fontSize:44,marginBottom:12,opacity:.2}}>👤</div>
                  <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,color:'#6b6460',margin:0}}>No registered users yet.</p>
                  <p style={{fontSize:12,color:'#a09890',marginTop:8}}>Customers who create an account will appear here.</p>
                </div>
              ) : (
                <div>
                  {users.map((u, i) => {
                    const userOrders = orders.filter(o => o.userId === u.id || (o.username && o.username.toLowerCase() === u.username.toLowerCase()));
                    return (
                      <div key={u.id} style={{padding:'18px 24px',borderBottom:i<users.length-1?'1px solid rgba(27,67,50,0.05)':'none'}}>
                        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:16,flexWrap:'wrap',marginBottom:8}}>
                          <div>
                            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
                              <span style={{fontSize:16,fontWeight:600,color:'#1b4332'}}>@{u.username}</span>
                              {u.name && <span style={{fontSize:14,fontWeight:500,color:'#1a1712'}}>({u.name})</span>}
                              <span style={{fontSize:11,color:'#2d6a4f',background:'rgba(45,106,79,0.08)',padding:'2px 8px',borderRadius:8,fontWeight:500}}>
                                {userOrders.length} order{userOrders.length !== 1 ? 's' : ''}
                              </span>
                            </div>
                            <div style={{display:'flex',gap:14,marginTop:6,fontSize:12,color:'#6b6460',flexWrap:'wrap'}}>
                              {u.name && <span>👤 Name: <b style={{color:'#1a1712'}}>{u.name}</b></span>}
                              {u.phone && <span>📞 Phone: <b style={{color:'#1a1712'}}>{u.phone}</b></span>}
                              {u.whatsapp && <span>💬 WhatsApp: <b style={{color:'#1a1712'}}>{u.whatsapp}</b></span>}
                              {u.email && <span>✉️ Email: <b style={{color:'#1a1712'}}>{u.email}</b></span>}
                              <span>Registered: {new Date(u.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                            </div>
                            {u.address && (
                              <div style={{marginTop:6,fontSize:12,color:'#6b6460'}}>
                                📍 Delivery Address: <b style={{color:'#1a1712',fontWeight:500}}>{u.address}</b>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Interested categories tags */}
                        {u.interestedCategories?.length > 0 && (
                          <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',marginTop:8}}>
                            <span style={{fontSize:11,color:'#a09890'}}>Interests:</span>
                            {u.interestedCategories.map(cat => (
                              <span key={cat} style={{fontSize:11,color:'#1b4332',background:'rgba(27,67,50,0.06)',padding:'2px 8px',borderRadius:6}}>
                                {cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SALE BAR & COUNTDOWN TIMER */}
        {tab === 'sale' && (
          <div style={{display:'flex',flexDirection:'column',gap:24}}>
            {/* Header / Intro Card */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:'24px 28px',display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:16}}>
              <div>
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:4}}>
                  <h2 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:600,color:'#1b4332',margin:0}}>Sale Bar &amp; Countdown Timer</h2>
                  <span style={{
                    fontSize:11,
                    fontWeight:600,
                    letterSpacing:.5,
                    padding:'3px 10px',
                    borderRadius:20,
                    background:saleBar.enabled ? 'rgba(45,106,79,0.1)' : 'rgba(160,152,144,0.15)',
                    color:saleBar.enabled ? '#2d6a4f' : '#6b6460',
                    border: `1px solid ${saleBar.enabled ? 'rgba(45,106,79,0.3)' : 'rgba(160,152,144,0.3)'}`,
                  }}>
                    {saleBar.enabled ? '● Active on Website' : '○ Inactive / Hidden'}
                  </span>
                </div>
                <p style={{fontSize:13,color:'#6b6460',margin:0,lineHeight:1.5}}>
                  Announcement marquee located right below the navigation tabs across every storefront page. The middle timer runs live and the entire bar automatically removes itself when it expires.
                </p>
              </div>

              <div style={{display:'flex',alignItems:'center',gap:10}}>
                {saleBar.enabled && (
                  <button
                    type="button"
                    onClick={() => saveSaleBar({ ...saleBar, enabled: false })}
                    disabled={saleBarSaving}
                    style={{
                      padding:'9px 18px',
                      borderRadius:24,
                      border:'1.5px solid rgba(180,60,60,0.25)',
                      background:'rgba(180,60,60,0.06)',
                      color:'#b44',
                      fontSize:12,
                      fontWeight:500,
                      cursor:saleBarSaving ? 'wait' : 'pointer',
                      transition:'all .15s'
                    }}
                  >
                    Remove Sale Bar Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => saveSaleBar()}
                  disabled={saleBarSaving}
                  style={{
                    padding:'10px 24px',
                    borderRadius:24,
                    border:'none',
                    background:'#1b4332',
                    color:'#fff',
                    fontSize:12,
                    fontWeight:600,
                    letterSpacing:.4,
                    cursor:saleBarSaving ? 'wait' : 'pointer',
                    boxShadow:'0 2px 10px rgba(27,67,50,0.2)',
                    transition:'all .15s'
                  }}
                >
                  {saleBarSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',overflow:'hidden'}}>
              <div style={{padding:'16px 24px',borderBottom:'1px solid rgba(27,67,50,0.07)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <span style={{fontSize:11,fontWeight:600,letterSpacing:'1.5px',textTransform:'uppercase',color:'#b8965a'}}>
                  ✦ Live Storefront Preview (Continuously Moving)
                </span>
                <span style={{fontSize:11,color:'#a09890'}}>
                  {saleBar.enabled ? 'Visible on website right now' : 'Currently hidden from storefront'}
                </span>
              </div>
              <div style={{background:'#1b4332',padding:'10px 0',overflow:'hidden',position:'relative'}}>
                <SaleBarPreview saleBar={saleBar} />
              </div>
            </div>

            {/* Configuration Form */}
            <div style={{display:'grid',gridTemplateColumns:'1.5fr 1fr',gap:24,alignItems:'start'}}>
              {/* Left Column: 3 Boxes Editor */}
              <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:'28px',display:'flex',flexDirection:'column',gap:24}}>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:600,color:'#1b4332',borderBottom:'1px solid rgba(27,67,50,0.07)',paddingBottom:12}}>
                  Content Configuration (3 Boxes)
                </div>

                {/* Box 1: Text first */}
                <div>
                  <Label hint="Left text block in the marquee (e.g. sale headline, discount highlight)">
                    Box 1: Primary Text *
                  </Label>
                  <FInput
                    value={saleBar.text1}
                    onChange={e => setSaleBar(prev => ({ ...prev, text1: e.target.value }))}
                    placeholder='e.g. "On-going limited time sale"'
                  />
                </div>

                {/* Box 2: Sale Countdown Timer */}
                <div style={{padding:'18px 20px',background:'#faf9f5',borderRadius:14,border:'1px solid rgba(27,67,50,0.1)'}}>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14}}>
                    <span style={{fontSize:13,fontWeight:600,color:'#1b4332'}}>
                      Box 2: Sale Countdown Timer
                    </span>
                    <span style={{fontSize:11,color:'#b8965a',fontWeight:500}}>
                      ⏱ Auto-hides when time ends
                    </span>
                  </div>

                  <div style={{display:'grid',gridTemplateColumns:'1fr 1.2fr',gap:14,marginBottom:14}}>
                    <div>
                      <Label hint="Timer prefix label">Label</Label>
                      <FInput
                        value={saleBar.timerLabel}
                        onChange={e => setSaleBar(prev => ({ ...prev, timerLabel: e.target.value }))}
                        placeholder="Sale countdown"
                      />
                    </div>
                    <div>
                      <Label hint="Target date &amp; time">Sale End Date &amp; Time</Label>
                      <input
                        type="datetime-local"
                        value={saleBar.endTime ? saleBar.endTime.slice(0, 16) : ''}
                        onChange={e => setSaleBar(prev => ({ ...prev, endTime: e.target.value }))}
                        style={{
                          width:'100%',
                          padding:'10px 14px',
                          background:'#fff',
                          border:'1.5px solid rgba(27,67,50,0.12)',
                          borderRadius:10,
                          color:'#1a1712',
                          fontSize:13,
                          fontFamily:"'DM Sans',sans-serif",
                          outline:'none',
                          boxSizing:'border-box'
                        }}
                      />
                    </div>
                  </div>

                  {/* Preset quick buttons */}
                  <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginTop:8}}>
                    <span style={{fontSize:11,color:'#a09890'}}>Quick Presets:</span>
                    {[
                      { label: '+1 Day', hours: 24 },
                      { label: '+3 Days', hours: 72 },
                      { label: '+1 Week', hours: 168 },
                      { label: '+2 Weeks', hours: 336 },
                    ].map(p => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          const target = new Date(Date.now() + p.hours * 60 * 60 * 1000);
                          const tzOffset = target.getTimezoneOffset() * 60000;
                          const localISOTime = new Date(target.getTime() - tzOffset).toISOString().slice(0, 16);
                          setSaleBar(prev => ({ ...prev, endTime: localISOTime }));
                        }}
                        style={{
                          padding:'4px 10px',
                          background:'#fff',
                          border:'1px solid rgba(27,67,50,0.15)',
                          borderRadius:16,
                          fontSize:11,
                          color:'#1b4332',
                          cursor:'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                    {saleBar.endTime && (
                      <button
                        type="button"
                        onClick={() => setSaleBar(prev => ({ ...prev, endTime: '' }))}
                        style={{
                          padding:'4px 10px',
                          background:'transparent',
                          border:'1px solid rgba(180,60,60,0.2)',
                          borderRadius:16,
                          fontSize:11,
                          color:'#b44',
                          cursor:'pointer'
                        }}
                      >
                        Clear Timer
                      </button>
                    )}
                  </div>
                </div>

                {/* Box 3: Another box of text */}
                <div>
                  <Label hint="Right text block in the marquee (e.g. shipping offer, coupon promo, or extra info)">
                    Box 3: Secondary Text *
                  </Label>
                  <FInput
                    value={saleBar.text2}
                    onChange={e => setSaleBar(prev => ({ ...prev, text2: e.target.value }))}
                    placeholder='e.g. "Any text admin can add here"'
                  />
                </div>

                {/* Banner Click Link (Optional) */}
                <div>
                  <Label hint="Optional link destination when visitors click on the sale bar (e.g. /books, /ebooks)">
                    Destination Link (Optional)
                  </Label>
                  <FInput
                    value={saleBar.link}
                    onChange={e => setSaleBar(prev => ({ ...prev, link: e.target.value }))}
                    placeholder="e.g. /books or /ebooks"
                  />
                </div>
              </div>

              {/* Right Column: Visibility & Guidance */}
              <div style={{display:'flex',flexDirection:'column',gap:20}}>
                {/* Status & Toggle Card */}
                <div style={{background:'#fff',borderRadius:20,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 4px 20px rgba(27,67,50,0.06)',padding:'24px'}}>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:600,color:'#1b4332',marginBottom:16}}>
                    Visibility Controls
                  </div>

                  <label style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',padding:'12px 14px',borderRadius:12,background:saleBar.enabled ? 'rgba(45,106,79,0.06)' : 'rgba(0,0,0,0.02)',border:`1.5px solid ${saleBar.enabled ? 'rgba(45,106,79,0.25)' : 'rgba(0,0,0,0.08)'}`,marginBottom:16}}>
                    <input
                      type="checkbox"
                      checked={Boolean(saleBar.enabled)}
                      onChange={e => setSaleBar(prev => ({ ...prev, enabled: e.target.checked }))}
                      style={{width:18,height:18,accentColor:'#1b4332',cursor:'pointer'}}
                    />
                    <div>
                      <div style={{fontSize:13,fontWeight:600,color:'#1b4332'}}>
                        {saleBar.enabled ? 'Sale Bar is Enabled' : 'Sale Bar is Disabled'}
                      </div>
                      <div style={{fontSize:11,color:'#6b6460'}}>
                        {saleBar.enabled ? 'Displayed below navigation tabs on all pages.' : 'Hidden from all visitors on the website.'}
                      </div>
                    </div>
                  </label>

                  <div style={{display:'flex',flexDirection:'column',gap:10}}>
                    <button
                      type="button"
                      onClick={() => saveSaleBar()}
                      disabled={saleBarSaving}
                      style={{
                        width:'100%',
                        padding:'12px 20px',
                        borderRadius:24,
                        border:'none',
                        background:'#1b4332',
                        color:'#fff',
                        fontSize:13,
                        fontWeight:600,
                        cursor:saleBarSaving ? 'wait' : 'pointer',
                        boxShadow:'0 4px 14px rgba(27,67,50,0.2)',
                        transition:'all .15s'
                      }}
                    >
                      {saleBarSaving ? 'Saving…' : 'Save & Apply'}
                    </button>
                    {saleBar.enabled && (
                      <button
                        type="button"
                        onClick={() => saveSaleBar({ ...saleBar, enabled: false })}
                        disabled={saleBarSaving}
                        style={{
                          width:'100%',
                          padding:'10px 20px',
                          borderRadius:24,
                          border:'1px solid rgba(180,60,60,0.25)',
                          background:'transparent',
                          color:'#b44',
                          fontSize:12,
                          fontWeight:500,
                          cursor:saleBarSaving ? 'wait' : 'pointer',
                          transition:'all .15s'
                        }}
                      >
                        Remove / Disable Sale Bar
                      </button>
                    )}
                  </div>
                </div>

                {/* Explanation Card */}
                <div style={{background:'#faf9f5',borderRadius:20,border:'1px solid rgba(27,67,50,0.1)',padding:'20px 22px',lineHeight:1.6}}>
                  <div style={{fontSize:12,fontWeight:600,color:'#1b4332',marginBottom:8,display:'flex',alignItems:'center',gap:6}}>
                    <span>✦</span> Automatic Expiry System
                  </div>
                  <p style={{fontSize:12,color:'#6b6460',margin:'0 0 10px'}}>
                    When the countdown timer ends (reaches 00:00:00), the sale bar <strong>automatically disappears</strong> from all pages so you never display expired promotions.
                  </p>
                  <p style={{fontSize:12,color:'#6b6460',margin:0}}>
                    You can also remove or re-enable the sale bar at any time using the toggle or "Remove" button above.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CURRENCIES MANAGEMENT TAB */}
        {tab === 'currencies' && (() => {
          const visibleCount = currencies.filter(c => c.visible).length;
          const hiddenCount = currencies.filter(c => !c.visible).length;

          const filteredCurrencies = currencies.filter(c => {
            if (currencyFilter === 'visible' && !c.visible) return false;
            if (currencyFilter === 'hidden' && c.visible) return false;
            if (currencySearch.trim()) {
              const q = currencySearch.trim().toLowerCase();
              return (
                (c.code || '').toLowerCase().includes(q) ||
                (c.name || '').toLowerCase().includes(q) ||
                (c.symbol || '').toLowerCase().includes(q)
              );
            }
            return true;
          });

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Header & Controls Card */}
              <div style={{ background: '#fff', borderRadius: 20, border: '1px solid rgba(27,67,50,0.07)', boxShadow: '0 4px 20px rgba(27,67,50,0.06)', padding: '24px 28px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
                  <div>
                    <h2 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 26, fontWeight: 600, color: '#1b4332', margin: 0 }}>
                      Currency Exchange System
                    </h2>
                    <p style={{ fontSize: 13, color: '#8c827a', margin: '6px 0 0', maxWidth: 640, lineHeight: 1.5 }}>
                      Live exchange rates for all world currencies are fetched from ExchangeRate-API and stored in your database. All foreign currencies are set to <strong>"Hide" by default</strong> — select which currencies you wish to make available to customers on the store.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={updateCurrenciesFromFrankfurter}
                      disabled={currencySyncing}
                      style={{
                        padding: '11px 22px',
                        borderRadius: 24,
                        border: 'none',
                        background: '#1b4332',
                        color: '#fff',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: currencySyncing ? 'wait' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        boxShadow: '0 4px 14px rgba(27,67,50,0.18)',
                        transition: 'all .15s',
                        opacity: currencySyncing ? 0.7 : 1,
                      }}
                    >
                      <span>↻</span>
                      <span>{currencySyncing ? 'Updating Exchange Rates…' : 'Update prices to match current exchange'}</span>
                    </button>
                  </div>
                </div>

                {/* Status overview cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
                  <div style={{ background: '#faf9f5', borderRadius: 14, border: '1px solid rgba(27,67,50,0.08)', padding: '14px 18px' }}>
                    <div style={{ fontSize: 11, color: '#8c827a', textTransform: 'uppercase', letterSpacing: '.5px' }}>Base Store Currency</div>
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontWeight: 600, color: '#1b4332', marginTop: 3 }}>
                      INR (₹)
                    </div>
                  </div>
                  <div style={{ background: visibleCount > 0 ? 'rgba(45,106,79,0.08)' : '#faf9f5', borderRadius: 14, border: visibleCount > 0 ? '1px solid rgba(45,106,79,0.25)' : '1px solid rgba(27,67,50,0.08)', padding: '14px 18px' }}>
                    <div style={{ fontSize: 11, color: visibleCount > 0 ? '#1b4332' : '#8c827a', textTransform: 'uppercase', letterSpacing: '.5px' }}>Visible to Customers</div>
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontWeight: 600, color: '#2d6a4f', marginTop: 3 }}>
                      {visibleCount}
                    </div>
                  </div>
                  <div style={{ background: '#faf9f5', borderRadius: 14, border: '1px solid rgba(27,67,50,0.08)', padding: '14px 18px' }}>
                    <div style={{ fontSize: 11, color: '#8c827a', textTransform: 'uppercase', letterSpacing: '.5px' }}>Hidden Currencies</div>
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontWeight: 600, color: '#8c827a', marginTop: 3 }}>
                      {hiddenCount}
                    </div>
                  </div>
                  <div style={{ background: '#faf9f5', borderRadius: 14, border: '1px solid rgba(27,67,50,0.08)', padding: '14px 18px' }}>
                    <div style={{ fontSize: 11, color: '#8c827a', textTransform: 'uppercase', letterSpacing: '.5px' }}>Last API Sync</div>
                    <div style={{ fontSize: 12.5, fontWeight: 500, color: currencyLastUpdated ? '#1b4332' : '#b8965a', marginTop: 6 }}>
                      {currencyLastUpdated ? fmt(currencyLastUpdated) : 'Never synced'}
                    </div>
                  </div>
                </div>

                {/* Filters and search */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, borderTop: '1px solid rgba(27,67,50,0.07)', paddingTop: 18 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {[
                      { id: 'all', label: `All (${currencies.length})` },
                      { id: 'visible', label: `Visible (${visibleCount})` },
                      { id: 'hidden', label: `Hidden (${hiddenCount})` },
                    ].map(flt => (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setCurrencyFilter(flt.id)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: 20,
                          border: currencyFilter === flt.id ? '1px solid #1b4332' : '1px solid rgba(27,67,50,0.12)',
                          background: currencyFilter === flt.id ? '#1b4332' : 'transparent',
                          color: currencyFilter === flt.id ? '#fff' : '#4a453f',
                          fontSize: 12,
                          fontWeight: currencyFilter === flt.id ? 600 : 400,
                          cursor: 'pointer',
                        }}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ position: 'relative', minWidth: 240, flex: 1, maxWidth: 360 }}>
                    <input
                      type="text"
                      value={currencySearch}
                      onChange={e => setCurrencySearch(e.target.value)}
                      placeholder="Search code or name (e.g. USD, EUR, Dollar)…"
                      style={{
                        width: '100%',
                        padding: '8px 14px 8px 34px',
                        background: '#faf9f5',
                        border: '1.5px solid rgba(27,67,50,0.1)',
                        borderRadius: 24,
                        fontSize: 13,
                        fontFamily: "'DM Sans',sans-serif",
                        outline: 'none',
                      }}
                    />
                    <svg style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', width: 14, height: 14, color: '#a09890' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                  </div>
                </div>
              </div>

              {/* Currencies Table / Card */}
              <div style={{ background: '#fff', borderRadius: 20, border: '1px solid rgba(27,67,50,0.07)', boxShadow: '0 4px 20px rgba(27,67,50,0.06)', overflow: 'hidden' }}>
                <div style={{ padding: '14px 24px', background: 'rgba(27,67,50,0.03)', borderBottom: '1px solid rgba(27,67,50,0.07)', display: 'grid', gridTemplateColumns: '140px 1.2fr 1.2fr 1fr 140px 140px', gap: 12, fontSize: 11, fontWeight: 600, color: '#8c827a', textTransform: 'uppercase', letterSpacing: '.6px' }}>
                  <span>Currency</span>
                  <span>Name</span>
                  <span>Exchange Rate (1 INR =)</span>
                  <span>Sample (₹100 =)</span>
                  <span>Store Status</span>
                  <span style={{ textAlign: 'right' }}>Action</span>
                </div>

                {filteredCurrencies.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#a09890', fontSize: 13 }}>
                    No currencies match your filter.
                  </div>
                ) : (
                  filteredCurrencies.map((c, idx) => {
                    const isToggling = Boolean(currencyToggling[c.code]);
                    const invRate = c.rate > 0 ? (1 / c.rate).toFixed(2) : '—';
                    return (
                      <div
                        key={c.code}
                        style={{
                          padding: '16px 24px',
                          borderBottom: idx < filteredCurrencies.length - 1 ? '1px solid rgba(27,67,50,0.05)' : 'none',
                          display: 'grid',
                          gridTemplateColumns: '140px 1.2fr 1.2fr 1fr 140px 140px',
                          alignItems: 'center',
                          gap: 12,
                          background: c.visible ? 'rgba(45,106,79,0.015)' : '#fff',
                        }}
                      >
                        {/* Currency Code & Symbol */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            padding: '4px 10px',
                            borderRadius: 14,
                            background: c.visible ? 'rgba(45,106,79,0.1)' : 'rgba(27,67,50,0.05)',
                            border: `1px solid ${c.visible ? 'rgba(45,106,79,0.25)' : 'rgba(27,67,50,0.1)'}`,
                            fontWeight: 700,
                            fontSize: 13,
                            color: '#1b4332',
                            letterSpacing: '.5px'
                          }}>
                            {c.code} {c.symbol}
                          </span>
                        </div>

                        {/* Name */}
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 500, color: '#1a1712' }}>{c.name}</div>
                          {c.isBase && <div style={{ fontSize: 11, color: '#b8965a', fontWeight: 600 }}>Default Base Currency</div>}
                        </div>

                        {/* Exchange rate */}
                        <div>
                          <div
                            title={c.rate ? `Exact exchange rate: ${c.rate} ${c.code}` : ''}
                            style={{ fontSize: 13, fontWeight: 600, color: '#1b4332' }}
                          >
                            {c.rate != null && c.rate !== '' && !isNaN(Number(c.rate))
                              ? (c.code === 'INR'
                                  ? '1.00 INR'
                                  : Number(c.rate) > 0 && Number(c.rate) < 0.005
                                  ? `< 0.01 ${c.code}`
                                  : `${Number(c.rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c.code}`)
                              : '—'}
                          </div>
                          {c.code !== 'INR' && c.rate > 0 && (
                            <div style={{ fontSize: 11, color: '#a09890' }}>
                              1 {c.code} ≈ ₹{Number(1 / c.rate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                          )}
                        </div>

                        {/* Sample conversion */}
                        <div>
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#2d6a4f', background: 'rgba(45,106,79,0.08)', padding: '3px 8px', borderRadius: 8 }}>
                            {formatCurrencyPrice(100, c)}
                          </span>
                        </div>

                        {/* Store Status */}
                        <div>
                          {c.visible ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 20, background: 'rgba(45,106,79,0.1)', color: '#2d6a4f', border: '1px solid rgba(45,106,79,0.3)', fontSize: 11, fontWeight: 600 }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2d6a4f' }}/>
                              Visible
                            </span>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 20, background: 'rgba(0,0,0,0.04)', color: '#8c827a', border: '1px solid rgba(0,0,0,0.08)', fontSize: 11, fontWeight: 500 }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#a09890' }}/>
                              Hidden
                            </span>
                          )}
                        </div>

                        {/* Action */}
                        <div style={{ textAlign: 'right' }}>
                          {c.isBase ? (
                            <span style={{ fontSize: 11.5, color: '#b8965a', fontWeight: 600, paddingRight: 4 }}>
                              Always Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleCurrencyVisible(c.code, !c.visible)}
                              disabled={isToggling}
                              style={{
                                padding: '6px 14px',
                                borderRadius: 20,
                                border: c.visible ? '1.5px solid rgba(180,60,60,0.3)' : '1.5px solid rgba(45,106,79,0.35)',
                                background: c.visible ? 'rgba(180,60,60,0.04)' : 'rgba(45,106,79,0.08)',
                                color: c.visible ? '#b44' : '#2d6a4f',
                                fontSize: 11.5,
                                fontWeight: 600,
                                cursor: isToggling ? 'wait' : 'pointer',
                                transition: 'all .15s',
                              }}
                            >
                              {isToggling ? 'Saving…' : c.visible ? 'Hide' : 'Show to Customers'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}
      </div>
      <Toast t={toast}/>
    </div>
  );
}

function SaleBarPreview({ saleBar }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    function tick() {
      if (!saleBar?.endTime) {
        setTimeLeft('12h 35m 32s (Sample)');
        return;
      }
      const diff = new Date(saleBar.endTime).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('00h 00m 00s (Ended)');
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);
      const pad = n => String(n).padStart(2, '0');
      setTimeLeft(days > 0 ? `${days}d ${hours}h ${pad(minutes)}m ${pad(seconds)}s` : `${hours}h ${pad(minutes)}m ${pad(seconds)}s`);
    }
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [saleBar?.endTime]);

  const t1 = saleBar?.text1 || 'On-going limited time sale';
  const label = saleBar?.timerLabel || 'Sale countdown';
  const t2 = saleBar?.text2 || 'Any text admin can add here';

  const unit = (
    <span style={{display:'inline-flex',alignItems:'center',gap:16,padding:'0 28px'}}>
      <span style={{color:'#faf9f5',fontSize:12.5,fontWeight:600,letterSpacing:'.4px',textTransform:'uppercase'}}>{t1}</span>
      <span style={{color:'#b8965a',fontSize:11}}>✦</span>
      <span style={{display:'inline-flex',alignItems:'center',gap:8,background:'rgba(184,150,90,0.16)',border:'1px solid rgba(212,171,112,0.45)',borderRadius:20,padding:'3px 14px',color:'#faf9f5',fontSize:12,fontWeight:500}}>
        <span style={{width:6,height:6,borderRadius:'50%',background:'#b8965a'}}/>
        <span style={{color:'#e8dfd8'}}>{label} :</span>
        <span style={{fontFamily:"monospace",fontWeight:700,color:'#ffd166',letterSpacing:'.5px'}}>{timeLeft}</span>
      </span>
      <span style={{color:'#b8965a',fontSize:11}}>✦</span>
      <span style={{color:'#e8dfd8',fontSize:12.5,fontWeight:400}}>{t2}</span>
      <span style={{color:'#b8965a',fontSize:11,marginLeft:4}}>✦</span>
    </span>
  );

  return (
    <div style={{display:'flex',width:'max-content',whiteSpace:'nowrap',animation:'saleMarqueeAnim 32s linear infinite'}}>
      {[0, 1, 2, 3].map(i => <span key={`p1-${i}`}>{unit}</span>)}
      {[0, 1, 2, 3].map(i => <span key={`p2-${i}`}>{unit}</span>)}
    </div>
  );
}

function Card({title,children}) {
  return (
    <div style={{background:'#fff',borderRadius:16,padding:28,border:'1px solid rgba(27,67,50,0.07)',boxShadow:'0 2px 12px rgba(27,67,50,0.04)'}}>
      <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,color:'#1b4332',fontWeight:500,marginBottom:20,paddingBottom:14,borderBottom:'1px solid rgba(27,67,50,0.06)'}}>{title}</div>
      {children}
    </div>
  );
}

// A book multi-select with manual reordering, used to curate the homepage's
// Featured Books / New Arrivals sections. `selected` is an ordered array of
// slugs; `onChange` receives the full next array.
function BookPicker({ title, hint, max, selected, books, onChange }) {
  const [q, setQ] = useState('');
  const bySlug = Object.fromEntries(books.map(b => [b.slug, b]));
  const atMax = max && selected.length >= max;
  const filtered = books.filter(b =>
    !q || b.title?.toLowerCase().includes(q.toLowerCase()) || b.author?.toLowerCase().includes(q.toLowerCase())
  );

  function toggle(slug) {
    if (selected.includes(slug)) onChange(selected.filter(s => s !== slug));
    else if (!atMax) onChange([...selected, slug]);
  }
  function move(slug, dir) {
    const idx = selected.indexOf(slug);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= selected.length) return;
    const next = [...selected];
    [next[idx], next[swap]] = [next[swap], next[idx]];
    onChange(next);
  }

  const smallBtn = {width:22,height:22,border:'1px solid rgba(27,67,50,0.15)',borderRadius:5,background:'transparent',color:'#6b6460',cursor:'pointer',fontSize:10,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0};

  return (
    <Card title={`${title} (${selected.length}${max?`/${max}`:''})`}>
      {hint && <p style={{fontSize:11,color:'#a09890',margin:'-10px 0 16px',lineHeight:1.6}}>{hint}</p>}
      {selected.length > 0 && (
        <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:16,paddingBottom:16,borderBottom:'1px solid rgba(27,67,50,0.07)'}}>
          {selected.map((slug, i) => (
            <div key={slug} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 10px',borderRadius:8,background:'rgba(27,67,50,0.04)'}}>
              <span style={{fontSize:11,color:'#a09890',width:14,flexShrink:0}}>{i+1}.</span>
              <span style={{flex:1,fontSize:12.5,color:'#1a1712',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{bySlug[slug]?.title || slug}</span>
              {bySlug[slug]?.comingSoon && <span style={{fontSize:9,color:'#b8965a',background:'rgba(184,150,90,0.12)',border:'1px solid rgba(184,150,90,0.25)',padding:'1px 6px',borderRadius:6,flexShrink:0,fontWeight:600}}>Coming Soon</span>}
              <button onClick={()=>move(slug,-1)} disabled={i===0} style={{...smallBtn,color:i===0?'#d8d3cb':'#6b6460'}}>▲</button>
              <button onClick={()=>move(slug,1)} disabled={i===selected.length-1} style={{...smallBtn,color:i===selected.length-1?'#d8d3cb':'#6b6460'}}>▼</button>
              <button onClick={()=>toggle(slug)} style={smallBtn}>✕</button>
            </div>
          ))}
        </div>
      )}
      <FInput value={q} onChange={e=>setQ(e.target.value)} placeholder="Search books to add…"/>
      <div style={{display:'flex',flexDirection:'column',gap:6,maxHeight:220,overflowY:'auto',marginTop:10,paddingRight:2}}>
        {filtered.length === 0 && <div style={{fontSize:12,color:'#a09890',padding:'8px 0'}}>No books match.</div>}
        {filtered.slice(0,40).map(b => {
          const sel = selected.includes(b.slug);
          const disabled = !sel && atMax;
          return (
            <div key={b.slug} onClick={()=>!disabled && toggle(b.slug)}
              style={{display:'flex',alignItems:'center',gap:10,padding:'7px 12px',borderRadius:8,border:`1px solid ${sel?'#1b4332':'rgba(27,67,50,0.1)'}`,background:sel?'rgba(27,67,50,0.05)':'#fff',cursor:disabled?'default':'pointer',opacity:disabled?0.45:1,fontSize:12.5}}>
              <span style={{width:15,height:15,borderRadius:4,border:`1.5px solid ${sel?'#1b4332':'rgba(27,67,50,0.22)'}`,background:sel?'#1b4332':'transparent',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                {sel && <svg width="8" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              </span>
              <span style={{flex:1,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.title}</span>
              {b.comingSoon && <span style={{fontSize:9,color:'#b8965a',background:'rgba(184,150,90,0.12)',border:'1px solid rgba(184,150,90,0.25)',padding:'1px 6px',borderRadius:6,flexShrink:0,fontWeight:600}}>Coming Soon</span>}
              <span style={{fontSize:11,color:'#a09890',flexShrink:0}}>{b.author}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Toast({t}) {
  return (
    <div style={{position:'fixed',bottom:24,left:'50%',transform:`translateX(-50%) translateY(${t.show?0:16}px)`,background:'#fff',border:`1px solid ${t.type==='success'?'rgba(45,106,79,0.3)':t.type==='error'?'rgba(180,60,60,0.3)':'rgba(27,67,50,0.12)'}`,borderRadius:12,padding:'12px 24px',fontSize:13,color:t.type==='success'?'#2d6a4f':t.type==='error'?'#b44':'#1a1712',boxShadow:'0 8px 32px rgba(27,67,50,0.12)',zIndex:999,opacity:t.show?1:0,transition:'opacity .3s,transform .3s',pointerEvents:'none',whiteSpace:'nowrap'}}>
      {t.msg}
    </div>
  );
}
