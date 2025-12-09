
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Send, Phone, User as UserIcon, Mail, Briefcase, CheckCircle, Lock, LogIn, Upload, Minus, Plus, X, Image as ImageIcon, ArrowLeft, ArrowRight, GripHorizontal, Youtube, Clock, LogOut } from 'lucide-react';
import { addInterest, addProperty } from '../services/storageService';
import { login, getCurrentUser, isAuthenticated, logout } from '../services/authService';
import { PropertyType } from '../types';

// Helper to format phone number
const formatPhoneNumber = (value: string) => {
  const numbers = value.replace(/\D/g, '').slice(0, 11);
  if (!numbers) return '';
  if (numbers.length <= 2) return `(${numbers}`;
  if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
  return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`;
};

const formatCurrency = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const numberValue = Number(digits) / 100;
  return numberValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

const processImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!file.type.match('image.*')) {
        reject(new Error("O arquivo selecionado não é uma imagem."));
        return;
      }
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 700; 
          const MAX_HEIGHT = 700;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
          } else {
            if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
            resolve(dataUrl);
          } else { reject(new Error("Erro ao processar contexto da imagem.")); }
        };
        img.onerror = () => reject(new Error("Erro ao carregar a imagem."));
      };
      reader.onerror = () => reject(new Error("Erro na leitura do arquivo."));
    });
};

const PartnerBroker: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(getCurrentUser());
  
  // States for Login/Request
  const [activeView, setActiveView] = useState<'LOGIN' | 'REQUEST'>('LOGIN');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');

  // States for Request Form
  const [reqLoading, setReqLoading] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);
  const [reqData, setReqData] = useState({ name: '', phone: '', email: '', creci: '' });

  // States for Property Registration (Logged In)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [propLoading, setPropLoading] = useState(false);
  const [propSuccess, setPropSuccess] = useState(false);
  const [draggedItem, setDraggedItem] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    type: PropertyType.APARTMENT,
    region: '',
    price: '',
    condoFee: '',
    iptu: '',
    videoUrl: '',
    bedrooms: 1,
    area: 0,
    description: '',
    images: [] as string[],
  });

  // --- Login Logic ---
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (login(loginEmail, loginPass)) {
      const loggedUser = getCurrentUser();
      // Allow Partner, Admin and Manager to access the form
      if (loggedUser) {
         setUser(loggedUser);
         setLoginError('');
      }
    } else {
      setLoginError('Credenciais inválidas ou acesso não liberado.');
    }
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setActiveView('LOGIN');
  };

  // --- Request Logic ---
  const handleReqChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      setReqData(prev => ({ ...prev, [name]: formatPhoneNumber(value) }));
      return;
    }
    setReqData(prev => ({ ...prev, [name]: value }));
  };

  const handleReqSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReqLoading(true);
    setTimeout(() => {
      addInterest({
        id: Date.now().toString(),
        type: PropertyType.APARTMENT,
        region: 'CADASTRO PARCEIRO',
        minBedrooms: 0,
        minArea: 0,
        buyerName: reqData.name,
        buyerPhone: reqData.phone,
        email: reqData.email,
        creci: reqData.creci,
        isPartnerRequest: true,
        characteristics: `Solicitação de Cadastro de Parceiro. CRECI: ${reqData.creci}. Email: ${reqData.email}`,
        createdAt: Date.now(),
      });
      localStorage.setItem('NOTIFY_LEAD', 'true');
      window.dispatchEvent(new Event('notify-lead'));
      setReqLoading(false);
      setReqSuccess(true);
    }, 1000);
  };

  // --- Property Registration Logic ---
  const handlePropChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (['price', 'condoFee', 'iptu'].includes(name)) {
       setFormData(prev => ({ ...prev, [name]: formatCurrency(value) }));
       return;
    }
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleIncrement = (field: 'bedrooms' | 'area') => {
    setFormData(prev => ({ ...prev, [field]: Number(prev[field]) + (field === 'area' ? 5 : 1) }));
  };

  const handleDecrement = (field: 'bedrooms' | 'area') => {
    setFormData(prev => ({ ...prev, [field]: Math.max(0, Number(prev[field]) - (field === 'area' ? 5 : 1)) }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      const remainingSlots = 10 - formData.images.length;
      if (remainingSlots <= 0) { alert("Limite de 10 fotos atingido."); return; }
      const filesToProcess = files.slice(0, remainingSlots);
      setPropLoading(true);
      try {
        const base64Images = await Promise.all(filesToProcess.map(processImage));
        setFormData(prev => ({ ...prev, images: [...prev.images, ...base64Images] }));
      } catch (error: any) { alert(error.message); } 
      finally { 
         setPropLoading(false);
         if (fileInputRef.current) fileInputRef.current.value = '';
      }
    }
  };

  const removeImage = (index: number) => {
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const moveImage = (index: number, direction: 'left' | 'right') => {
      const newImages = [...formData.images];
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex >= 0 && targetIndex < newImages.length) {
        [newImages[index], newImages[targetIndex]] = [newImages[targetIndex], newImages[index]];
        setFormData(prev => ({ ...prev, images: newImages }));
      }
  };

  // Drag logic
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedItem(index);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    if (draggedItem === null || draggedItem === targetIndex) return;
    const newImages = [...formData.images];
    const itemToMove = newImages[draggedItem];
    newImages.splice(draggedItem, 1);
    newImages.splice(targetIndex, 0, itemToMove);
    setFormData(prev => ({ ...prev, images: newImages }));
    setDraggedItem(null);
  };

  const handlePropSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPropLoading(true);
    const parseCurrency = (val: string) => {
       const clean = val.replace(/[^\d,]/g, '').replace(',', '.');
       return clean ? parseFloat(clean) : 0;
    };

    setTimeout(() => {
      try {
        addProperty({
          id: Date.now().toString(),
          ...formData,
          condoName: '', // Optional or hidden
          price: parseCurrency(formData.price),
          condoFee: parseCurrency(formData.condoFee),
          iptu: parseCurrency(formData.iptu),
          bedrooms: Number(formData.bedrooms),
          area: Number(formData.area),
          // Auto-fill owner info from Partner Account
          ownerName: `${user?.name} (Parceiro)`,
          ownerPhone: user?.phone || '',
          description: `[PARCERIA - CRECI: ${user?.creci || 'N/A'}] ${formData.description}`,
          status: 'PENDING',
          images: formData.images.length > 0 ? formData.images : ['https://via.placeholder.com/800x600?text=Sem+Foto'],
          createdAt: Date.now(),
        });
        localStorage.setItem('NOTIFY_PROPERTY', 'true');
        window.dispatchEvent(new Event('notify-property'));
        setPropLoading(false);
        setPropSuccess(true);
        setTimeout(() => {
            setPropSuccess(false);
            // Reset form
            setFormData({
                type: PropertyType.APARTMENT,
                region: '',
                price: '',
                condoFee: '',
                iptu: '',
                videoUrl: '',
                bedrooms: 1,
                area: 0,
                description: '',
                images: [],
            });
        }, 5000);
      } catch (error: any) {
        setPropLoading(false);
        if (error.name === 'QuotaExceededError' || error.code === 22) {
          alert("Erro: Armazenamento cheio. Tente reduzir o tamanho das fotos.");
        } else { alert("Erro ao salvar."); }
      }
    }, 1000);
  };

  // === RENDER LOGGED IN VIEW (REGISTER PROPERTY) ===
  // Modified to allow ADMIN and MANAGER to view this form as well
  if (user && (user.role === 'PARTNER' || user.role === 'ADMIN' || user.role === 'MANAGER')) {
      if (propSuccess) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center p-6 bg-slate-50">
                <div className="bg-white p-8 rounded-lg shadow-xl text-center max-w-md">
                <div className="flex justify-center mb-4"><CheckCircle className="h-16 w-16 text-green-500" /></div>
                <h2 className="text-2xl font-serif font-bold text-navy-900 mb-2">Imóvel Enviado!</h2>
                <p className="text-slate-600 mb-4">Sua captação foi registrada e está pendente de aprovação.</p>
                <button onClick={() => setPropSuccess(false)} className="w-full py-2 bg-navy-900 text-white rounded-sm">Cadastrar Novo</button>
                </div>
            </div>
        );
      }

      return (
        <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="flex justify-between items-center mb-8 bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                <div>
                    <h2 className="text-xl font-bold text-navy-900">Olá, {user.name}</h2>
                    <p className="text-sm text-slate-500">CRECI: {user.creci || 'N/A'} | Área do Parceiro</p>
                </div>
                <button onClick={handleLogout} className="flex items-center gap-2 text-red-500 hover:text-red-700 font-medium text-sm">
                    <LogOut className="h-4 w-4" /> Sair
                </button>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6 md:p-8 border border-slate-100">
                <div className="mb-6 border-b pb-4">
                    <h3 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                        <Briefcase className="h-5 w-5 text-gold-500" />
                        Cadastrar Nova Oportunidade
                    </h3>
                    <p className="text-sm text-slate-500">Cadastre o imóvel do seu cliente para split de comissão.</p>
                </div>

                <form onSubmit={handlePropSubmit}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                            <select name="type" value={formData.type} onChange={handlePropChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white">
                                {Object.values(PropertyType).map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Região</label>
                            <input type="text" name="region" value={formData.region} onChange={handlePropChange} required className="w-full p-2 border border-slate-300 rounded-sm bg-white" placeholder="Ex: Jardim Oceânico" />
                        </div>
                        
                        <div className="p-4 bg-slate-50 rounded border border-slate-100 col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                             <div>
                                <label className="block text-xs font-bold text-navy-900 mb-1">Valor Venda</label>
                                <input type="text" name="price" value={formData.price} onChange={handlePropChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white" placeholder="R$ 0,00" />
                             </div>
                             <div>
                                <label className="block text-xs font-bold text-slate-600 mb-1">Condomínio</label>
                                <input type="text" name="condoFee" value={formData.condoFee} onChange={handlePropChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white" placeholder="R$ 0,00" />
                             </div>
                             <div>
                                <label className="block text-xs font-bold text-slate-600 mb-1">IPTU</label>
                                <input type="text" name="iptu" value={formData.iptu} onChange={handlePropChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white" placeholder="R$ 0,00" />
                             </div>
                        </div>

                        <div>
                           <label className="block text-sm font-medium text-slate-700 mb-1">Link Vídeo (YouTube)</label>
                           <input type="url" name="videoUrl" value={formData.videoUrl} onChange={handlePropChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white" placeholder="https://..." />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Quartos</label>
                                <div className="flex items-center border border-slate-300 rounded-sm bg-white">
                                    <button type="button" onClick={() => handleDecrement('bedrooms')} className="p-2 px-3 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors"><Minus className="h-4 w-4" /></button>
                                    <input type="number" name="bedrooms" value={formData.bedrooms} onChange={handlePropChange} className="w-full p-2 text-center border-none bg-transparent focus:ring-0 text-navy-900" />
                                    <button type="button" onClick={() => handleIncrement('bedrooms')} className="p-2 px-3 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors"><Plus className="h-4 w-4" /></button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Área (m²)</label>
                                <div className="flex items-center border border-slate-300 rounded-sm bg-white">
                                    <button type="button" onClick={() => handleDecrement('area')} className="p-2 px-3 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors"><Minus className="h-4 w-4" /></button>
                                    <input type="number" name="area" value={formData.area || ''} placeholder="0" onChange={handlePropChange} className="w-full p-2 text-center border-none bg-transparent focus:ring-0 text-navy-900" />
                                    <button type="button" onClick={() => handleIncrement('area')} className="p-2 px-3 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors"><Plus className="h-4 w-4" /></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-slate-700 mb-2">Fotos ({formData.images.length}/10)</label>
                        <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" multiple accept="image/*" />
                        
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                            <div onClick={() => formData.images.length < 10 && fileInputRef.current?.click()} className="aspect-square border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 hover:border-gold-500 hover:text-gold-500 cursor-pointer transition-colors bg-slate-50">
                                {propLoading ? <div className="animate-spin h-6 w-6 border-b-2 border-current rounded-full"></div> : <Upload className="h-8 w-8 mb-1" />}
                                <span className="text-xs font-bold">Adicionar</span>
                            </div>
                            {formData.images.map((img, index) => (
                                <div key={index} draggable onDragStart={(e) => handleDragStart(e, index)} onDragOver={(e) => handleDragOver(e, index)} onDrop={(e) => handleDrop(e, index)} onDragEnd={() => setDraggedItem(null)} className="aspect-square relative group rounded-lg overflow-hidden border border-slate-200">
                                    <img src={img} className="w-full h-full object-cover" />
                                    <button type="button" onClick={() => removeImage(index)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"><X className="h-3 w-3" /></button>
                                    <div className="absolute bottom-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {index > 0 && <button type="button" onClick={() => moveImage(index, 'left')} className="bg-white text-navy-900 rounded-full p-1"><ArrowLeft className="h-3 w-3" /></button>}
                                        {index < formData.images.length - 1 && <button type="button" onClick={() => moveImage(index, 'right')} className="bg-white text-navy-900 rounded-full p-1"><ArrowRight className="h-3 w-3" /></button>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
                        <textarea name="description" rows={4} maxLength={500} value={formData.description} onChange={handlePropChange} className="w-full p-3 border border-slate-300 rounded-sm bg-white" placeholder="Detalhes importantes..."></textarea>
                    </div>

                    <div className="text-right">
                        <button type="submit" disabled={propLoading} className="px-8 py-3 bg-navy-900 text-white font-bold rounded-sm hover:bg-navy-800 transition-colors disabled:opacity-50">
                            {propLoading ? 'Enviando...' : 'Cadastrar Imóvel'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
      );
  }

  // === RENDER GUEST VIEW (LOGIN / REQUEST) ===
  if (reqSuccess) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 bg-slate-50">
        <div className="bg-white p-8 rounded-lg shadow-xl text-center max-w-md border-t-4 border-gold-500">
          <div className="flex justify-center mb-6"><CheckCircle className="h-20 w-20 text-green-500" /></div>
          <h2 className="text-2xl font-serif font-bold text-navy-900 mb-2">Solicitação Enviada!</h2>
          <p className="text-slate-600 mb-6 font-medium">Aguarde o contato da nossa equipe para liberação do seu acesso.</p>
          <button onClick={() => { setReqSuccess(false); setActiveView('LOGIN'); }} className="w-full py-3 bg-navy-900 text-white font-bold rounded-sm">Ir para Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-96px)] bg-slate-100 flex items-center justify-center p-4">
       <div className="max-w-4xl w-full bg-white rounded-lg shadow-2xl overflow-hidden flex flex-col md:flex-row min-h-[500px]">
          
          {/* Left Side: Navigation / Info */}
          <div className="w-full md:w-5/12 bg-navy-900 text-white p-8 flex flex-col justify-between relative overflow-hidden">
              <div className="relative z-10">
                 <div className="bg-gold-500 w-12 h-12 rounded-full flex items-center justify-center mb-6 shadow-lg">
                    <Briefcase className="h-6 w-6 text-navy-900" />
                 </div>
                 <h2 className="text-2xl font-serif font-bold mb-4">Área do Parceiro</h2>
                 <p className="text-slate-300 text-sm mb-8">
                    Plataforma exclusiva para corretores parceiros cadastrarem imóveis e gerenciarem oportunidades em conjunto.
                 </p>
              </div>

              <div className="relative z-10 space-y-3">
                 <button 
                   onClick={() => setActiveView('LOGIN')}
                   className={`w-full py-3 px-4 rounded-sm flex items-center gap-3 transition-all ${activeView === 'LOGIN' ? 'bg-white text-navy-900 font-bold' : 'bg-navy-800 text-slate-300 hover:bg-navy-700'}`}
                 >
                    <LogIn className="h-5 w-5" /> Já sou cadastrado
                 </button>
                 <button 
                   onClick={() => setActiveView('REQUEST')}
                   className={`w-full py-3 px-4 rounded-sm flex items-center gap-3 transition-all ${activeView === 'REQUEST' ? 'bg-white text-navy-900 font-bold' : 'bg-navy-800 text-slate-300 hover:bg-navy-700'}`}
                 >
                    <UserIcon className="h-5 w-5" /> Quero ser parceiro
                 </button>
              </div>

              {/* Decorative Background */}
              <div className="absolute -bottom-10 -right-10 opacity-10 pointer-events-none">
                 <ShieldAlert className="w-64 h-64 transform rotate-12" />
              </div>
          </div>

          {/* Right Side: Dynamic Form */}
          <div className="w-full md:w-7/12 p-8 md:p-12 bg-white flex flex-col justify-center">
             
             {activeView === 'LOGIN' ? (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                   <h3 className="text-xl font-bold text-navy-900 mb-6 border-b pb-2">Acesso ao Sistema</h3>
                   <form onSubmit={handleLogin} className="space-y-5">
                      {loginError && <div className="p-3 bg-red-50 text-red-600 text-sm rounded border-l-4 border-red-500">{loginError}</div>}
                      <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">E-mail</label>
                         <input type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" placeholder="seu@email.com" required />
                      </div>
                      <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">Senha</label>
                         <input type="password" value={loginPass} onChange={e => setLoginPass(e.target.value)} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" placeholder="••••••••" required />
                      </div>
                      <button type="submit" className="w-full py-3 bg-gold-500 hover:bg-gold-400 text-navy-900 font-bold rounded-sm shadow-md transition-colors mt-2">Entrar</button>
                   </form>
                </div>
             ) : (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                   <h3 className="text-xl font-bold text-navy-900 mb-6 border-b pb-2">Solicitar Cadastro</h3>
                   <form onSubmit={handleReqSubmit} className="space-y-4">
                      <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo</label>
                         <input type="text" name="name" value={reqData.name} onChange={handleReqChange} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" required />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                            <input type="tel" name="phone" value={reqData.phone} onChange={handleReqChange} maxLength={15} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" required />
                         </div>
                         <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">CRECI</label>
                            <input type="text" name="creci" value={reqData.creci} onChange={handleReqChange} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" required />
                         </div>
                      </div>
                      <div>
                         <label className="block text-sm font-medium text-slate-700 mb-1">E-mail Corporativo</label>
                         <input type="email" name="email" value={reqData.email} onChange={handleReqChange} className="w-full p-3 border border-slate-300 rounded-sm bg-slate-50" required />
                      </div>
                      <button type="submit" disabled={reqLoading} className="w-full py-3 bg-navy-900 text-white font-bold rounded-sm hover:bg-navy-800 transition-colors mt-2">
                         {reqLoading ? 'Enviando...' : 'Enviar Solicitação'}
                      </button>
                   </form>
                </div>
             )}

          </div>
       </div>
    </div>
  );
};

export default PartnerBroker;
