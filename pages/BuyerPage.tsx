
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { PropertyType, Property } from '../types';
import { getProperties, addInterest, addMatch } from '../services/storageService';
import { Search, BedDouble, Ruler, MapPin, Heart, X, Phone, User as UserIcon, CheckCircle, Minus, Plus, DollarSign, Youtube, AlertTriangle, Info, ChevronLeft, ChevronRight, Camera, Hash, Building } from 'lucide-react';

// Helper to format phone number as (XX) XXXXX-XXXX
const formatPhoneNumber = (value: string) => {
  const numbers = value.replace(/\D/g, '').slice(0, 11);
  
  if (!numbers) return '';
  
  if (numbers.length <= 2) return `(${numbers}`;
  if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
  return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`;
};

// Helper to format currency BRL
const formatCurrency = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const numberValue = Number(digits) / 100;
  return numberValue.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
};

const BuyerPage: React.FC = () => {
  const location = useLocation();
  const targetPropertyId = location.state?.propertyId;
  const isPreviewMode = !!location.state?.isPreview;
  const [isBrowsingAll, setIsBrowsingAll] = useState(!!location.state?.showAll);
  const [step, setStep] = useState<'FORM' | 'LIST'>(
    location.state?.showAll || targetPropertyId ? 'LIST' : 'FORM'
  );
  
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Filter Form State
  const [buyerInfo, setBuyerInfo] = useState({
    type: PropertyType.APARTMENT,
    region: '',
    minBedrooms: 2,
    minArea: 0,
    maxPrice: '', // String for input masking
    characteristics: '',
    buyerName: '',
    buyerPhone: '',
  });

  // Modal / Lead Capture State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  
  // Full Details Modal State
  const [detailsProperty, setDetailsProperty] = useState<Property | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const [contactForm, setContactForm] = useState({ name: '', phone: '' });
  const [matchSuccess, setMatchSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (step === 'LIST') {
      const allProperties = getProperties();
      
      if (targetPropertyId) {
        // If navigating with a specific property ID (e.g., from Backoffice Preview)
        const specific = allProperties.find(p => String(p.id) === String(targetPropertyId));
        
        if (specific) {
           // Allow viewing if it's Approved OR if it's Preview Mode
           if (specific.status === 'APPROVED' || isPreviewMode) {
              setProperties([specific]);
           } else {
              setProperties([]); // Don't show if pending and not in preview mode
           }
        }
      } else if (isBrowsingAll) {
        // Normal browsing - only show approved
        const approvedProperties = allProperties.filter(p => p.status === 'APPROVED');
        setProperties(approvedProperties);
      } else {
        // Filtering - only show approved
        const approvedProperties = allProperties.filter(p => p.status === 'APPROVED');
        const filtered = approvedProperties.filter(p => {
          const typeMatch = p.type === buyerInfo.type;
          const bedMatch = p.bedrooms >= buyerInfo.minBedrooms;
          return typeMatch && bedMatch;
        });
        setProperties(filtered);
      }
    }
  }, [step, buyerInfo, isBrowsingAll, targetPropertyId, isPreviewMode]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    if (name === 'buyerPhone') {
      const formatted = formatPhoneNumber(value);
      setBuyerInfo(prev => ({ ...prev, [name]: formatted }));
      return;
    }

    if (name === 'maxPrice') {
      const formatted = formatCurrency(value);
      setBuyerInfo(prev => ({ ...prev, [name]: formatted }));
      return;
    }

    setBuyerInfo(prev => ({ ...prev, [name]: value }));
  };

  const handleIncrement = (field: 'minBedrooms' | 'minArea') => {
    setBuyerInfo(prev => ({
       ...prev,
       [field]: Number(prev[field]) + (field === 'minArea' ? 5 : 1)
    }));
  };

  const handleDecrement = (field: 'minBedrooms' | 'minArea') => {
    setBuyerInfo(prev => ({
       ...prev,
       [field]: Math.max(0, Number(prev[field]) - (field === 'minArea' ? 5 : 1))
    }));
  };

  const handleContactChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === 'phone') {
      const formatted = formatPhoneNumber(value);
      setContactForm(prev => ({ ...prev, [name]: formatted }));
      return;
    }

    setContactForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmitInterest = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Parse BRL string back to number
    const cleanPriceString = buyerInfo.maxPrice.replace(/[^\d,]/g, '').replace(',', '.');
    const finalMaxPrice = cleanPriceString ? parseFloat(cleanPriceString) : 0;

    setTimeout(() => {
      addInterest({
        id: Date.now().toString(),
        ...buyerInfo,
        minBedrooms: Number(buyerInfo.minBedrooms),
        minArea: Number(buyerInfo.minArea),
        maxPrice: finalMaxPrice,
        createdAt: Date.now(),
      });
      
      // Trigger GREEN notification for new LEAD
      localStorage.setItem('NOTIFY_LEAD', 'true');
      window.dispatchEvent(new Event('notify-lead'));

      // Pre-fill the contact form for the list view if they used the filter
      setContactForm({
          name: buyerInfo.buyerName,
          phone: buyerInfo.buyerPhone
      });

      setLoading(false);
      setIsBrowsingAll(false); 
      setStep('LIST');
    }, 800);
  };

  // --- Lead Modal Logic ---
  const openInterestModal = (property: Property) => {
    setSelectedProperty(property);
    setIsModalOpen(true);
    // If details modal is open, we can keep it open or close it. 
    // Keeping it open allows them to see info while filling form, 
    // but might be too cluttered on mobile. Let's keep it simple:
    // We can show the lead modal ON TOP of details modal (z-index).
  };

  const closeInterestModal = () => {
    setIsModalOpen(false);
    setSelectedProperty(null);
  };

  const confirmInterest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;

    addMatch({
      id: `match-${Date.now()}`,
      propertyId: selectedProperty.id,
      buyerId: `buyer-${Date.now()}`, 
      buyerName: contactForm.name || 'Visitante Web',
      buyerContact: contactForm.phone || 'Não informado',
      status: 'PENDING',
      createdAt: Date.now(),
    });

    // Trigger GREEN notification for new LEAD (Match)
    localStorage.setItem('NOTIFY_LEAD', 'true');
    window.dispatchEvent(new Event('notify-lead'));

    setMatchSuccess(selectedProperty.id);
    closeInterestModal();
    
    // Also close details modal if open
    setDetailsProperty(null);
    
    setTimeout(() => setMatchSuccess(null), 3000);
  };

  // --- Full Details & Gallery Logic ---
  const openDetails = (property: Property) => {
    setDetailsProperty(property);
    setCurrentImageIndex(0);
  };

  const closeDetails = () => {
    setDetailsProperty(null);
  };

  const nextImage = () => {
    if (!detailsProperty) return;
    setCurrentImageIndex((prev) => (prev + 1) % detailsProperty.images.length);
  };

  const prevImage = () => {
    if (!detailsProperty) return;
    setCurrentImageIndex((prev) => (prev - 1 + detailsProperty.images.length) % detailsProperty.images.length);
  };

  if (step === 'FORM') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
           <h2 className="text-3xl font-serif font-bold text-navy-900">Perfil do Imóvel</h2>
           <p className="text-lg font-medium text-navy-800 mt-4 max-w-2xl mx-auto">
             Diga-nos o que procura para conectarmos você as melhores oportunidades.
           </p>
        </div>

        <form onSubmit={handleSubmitInterest} className="bg-white p-8 rounded-lg shadow-lg border border-slate-100">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Imóvel</label>
               <select name="type" value={buyerInfo.type} onChange={handleInputChange} className="w-full p-2 border border-slate-300 rounded-sm bg-white focus:ring-2 focus:ring-navy-900 focus:border-transparent">
                 {Object.values(PropertyType).map(t => <option key={t} value={t}>{t}</option>)}
               </select>
             </div>
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Região Preferencial</label>
               <input type="text" name="region" placeholder="Ex: Orla, Península..." value={buyerInfo.region} onChange={handleInputChange} required className="w-full p-2 border border-slate-300 rounded-sm bg-white focus:ring-2 focus:ring-navy-900 focus:border-transparent" />
             </div>
             
             {/* Min Bedrooms with Buttons */}
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Mínimo de Quartos</label>
               <div className="flex items-center border border-slate-300 rounded-sm bg-white focus-within:ring-2 focus-within:ring-gold-500 focus-within:border-gold-500 shadow-sm">
                  <button type="button" onClick={() => handleDecrement('minBedrooms')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors">
                     <Minus className="h-4 w-4" />
                  </button>
                  <input 
                      type="number" 
                      name="minBedrooms" 
                      min="0" 
                      value={buyerInfo.minBedrooms} 
                      onChange={handleInputChange} 
                      required 
                      className="w-full p-2 text-center border-none focus:ring-0 bg-transparent caret-gold-600 appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                  />
                  <button type="button" onClick={() => handleIncrement('minBedrooms')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors">
                     <Plus className="h-4 w-4" />
                  </button>
               </div>
             </div>

             {/* Min Area with Buttons */}
             <div>
               <label className="block text-sm font-medium text-slate-700 mb-1">Área Mínima (m²)</label>
               <div className="flex items-center border border-slate-300 rounded-sm bg-white focus-within:ring-2 focus-within:ring-gold-500 focus-within:border-gold-500 shadow-sm">
                  <button type="button" onClick={() => handleDecrement('minArea')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors">
                     <Minus className="h-4 w-4" />
                  </button>
                  <input 
                      type="number" 
                      name="minArea" 
                      min="0" 
                      value={buyerInfo.minArea || ''} 
                      onChange={handleInputChange} 
                      required 
                      placeholder="0"
                      className="w-full p-2 text-center border-none focus:ring-0 bg-transparent caret-gold-600 appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                  />
                  <button type="button" onClick={() => handleIncrement('minArea')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors">
                     <Plus className="h-4 w-4" />
                  </button>
               </div>
             </div>

             {/* Max Investment (New Field) */}
             <div className="col-span-1 md:col-span-2">
               <label className="block text-sm font-medium text-slate-700 mb-1">Valor Máximo do Investimento <span className="text-slate-400 font-normal">(Opcional)</span></label>
               <input 
                  type="text" 
                  name="maxPrice" 
                  placeholder="R$ 0,00" 
                  value={buyerInfo.maxPrice} 
                  onChange={handleInputChange} 
                  className="w-full p-2 border border-slate-300 rounded-sm bg-white focus:ring-2 focus:ring-navy-900 focus:border-transparent" 
                />
             </div>
             
             {/* Characteristics Field */}
             <div className="col-span-1 md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Características do Imóvel que busca <span className="text-slate-400 font-normal">(Opcional)</span></label>
                <textarea 
                  name="characteristics" 
                  maxLength={280}
                  rows={2}
                  placeholder="Ex: Sol da manhã, andar alto, vista livre..."
                  value={buyerInfo.characteristics} 
                  onChange={handleInputChange} 
                  className="w-full p-2 border border-slate-300 rounded-sm bg-white resize-none focus:ring-2 focus:ring-navy-900"
                />
                <div className="text-right text-xs text-slate-400 mt-1">
                  {buyerInfo.characteristics.length}/280
                </div>
             </div>

             <div className="col-span-1 md:col-span-2 pt-4 border-t border-slate-100">
                <h3 className="text-md font-semibold text-navy-800 mb-4">Seus Contatos</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <input type="text" name="buyerName" placeholder="Seu Nome" value={buyerInfo.buyerName} onChange={handleInputChange} required className="w-full p-2 border border-slate-300 rounded-sm bg-white focus:ring-2 focus:ring-navy-900 focus:border-transparent bg-white" />
                  <input type="tel" name="buyerPhone" maxLength={15} placeholder="(21) 99999-9999" value={buyerInfo.buyerPhone} onChange={handleInputChange} required className="w-full p-2 border border-slate-300 rounded-sm bg-white focus:ring-2 focus:ring-navy-900 focus:border-transparent bg-white" />
                </div>
             </div>
           </div>

           <div className="mt-8 text-center">
             <button type="submit" disabled={loading} className="bg-navy-900 text-white px-8 py-3 rounded-sm font-semibold hover:bg-navy-800 transition-colors disabled:opacity-50">
               {loading ? 'Processando...' : 'Perfil do imóvel'}
             </button>
           </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 relative">
      {/* PREVIEW MODE BANNER */}
      {isPreviewMode && (
         <div className="mb-6 bg-amber-100 border-l-4 border-amber-500 p-4 rounded-r shadow-md flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-amber-600" />
            <div>
               <h3 className="text-sm font-bold text-amber-800">MODO DE PRÉ-VISUALIZAÇÃO (GESTOR)</h3>
               <p className="text-xs text-amber-700">Você está visualizando este imóvel antes da publicação. Clientes não têm acesso a esta página ainda.</p>
            </div>
         </div>
      )}

      <div className="flex justify-between items-center mb-8">
        <h2 className="text-3xl font-serif font-bold text-navy-900">
          {isBrowsingAll || targetPropertyId ? 'Todos os Imóveis' : 'Imóveis Disponíveis'}
        </h2>
        <button onClick={() => setStep('FORM')} className="text-sm text-slate-500 underline hover:text-navy-900">Alterar Filtros</button>
      </div>

      {properties.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-lg border border-slate-200">
          <Search className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <p className="text-lg text-slate-500">Nenhum imóvel encontrado com esses critérios exatos no momento.</p>
          <p className="text-sm text-slate-400 mt-2">Nossos gestores buscarão opções off-market para você.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {properties.map(prop => (
            <div key={prop.id} className="bg-white rounded-lg shadow-md overflow-hidden border border-slate-100 hover:shadow-xl transition-shadow flex flex-col">
              <div className="h-56 w-full bg-slate-200 relative group">
                <img src={prop.images[0]} alt="Imóvel" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                
                {/* Status / Type Badge */}
                <div className="absolute top-4 right-4 bg-white/90 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide text-navy-900 shadow-sm">
                  {prop.type}
                </div>
                
                {/* Preview Badge if pending */}
                {prop.status === 'PENDING' && (
                  <div className="absolute top-4 left-4 bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide shadow-sm">
                     PENDENTE
                  </div>
                )}

                {/* Video Icon Link */}
                {prop.videoUrl && (
                  <a 
                    href={prop.videoUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="absolute top-4 left-4 bg-red-600/90 text-white p-2 rounded-full hover:bg-red-600 hover:scale-110 transition-all shadow-md flex items-center justify-center z-20"
                    title="Ver vídeo do imóvel"
                    onClick={(e) => e.stopPropagation()}
                    style={prop.status === 'PENDING' ? {top: '3rem'} : {}}
                  >
                    <Youtube className="h-5 w-5 fill-current" />
                  </a>
                )}

                {/* Price Display on Card */}
                {prop.price && prop.price > 0 && (
                   <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/70 to-transparent p-4 pt-10">
                      <p className="text-white font-bold text-lg">
                        {prop.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </p>
                   </div>
                )}
              </div>
              <div className="p-6 flex-grow flex flex-col">
                 <div className="mb-4">
                    {/* Reference ID Display */}
                    <span className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-1 block">Ref: {prop.id}</span>
                    <h3 className="text-xl font-serif font-semibold text-navy-900 mb-1">{prop.condoName || 'Condomínio Exclusivo'}</h3>
                    <div className="flex items-center text-slate-500 text-sm">
                      <MapPin className="h-4 w-4 mr-1" />
                      {prop.region}
                    </div>
                 </div>
                 
                 <div className="flex items-center justify-between mb-6 text-sm text-slate-600 border-y border-slate-100 py-3">
                    <div className="flex items-center">
                      <BedDouble className="h-4 w-4 mr-2 text-gold-500" />
                      <span>{prop.bedrooms} Quartos</span>
                    </div>
                    <div className="flex items-center">
                      <Ruler className="h-4 w-4 mr-2 text-gold-500" />
                      <span>{prop.area} m²</span>
                    </div>
                 </div>

                 <p className="text-slate-500 text-sm line-clamp-3 mb-6 italic">
                   "{prop.description || 'Descrição sob consulta.'}"
                 </p>

                 <div className="mt-auto flex gap-2">
                   <button 
                     onClick={() => openDetails(prop)}
                     className="flex-1 py-3 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-navy-900 transition-colors font-medium rounded-sm flex items-center justify-center gap-2"
                   >
                     <Info className="h-4 w-4" />
                     Detalhes
                   </button>
                   
                   {matchSuccess === prop.id ? (
                     <div className="flex-1 py-3 bg-green-50 text-green-700 text-center text-sm font-medium rounded-sm border border-green-200 flex items-center justify-center gap-2">
                       <CheckCircle className="h-4 w-4" />
                       Enviado
                     </div>
                   ) : (
                     <button 
                       onClick={() => openInterestModal(prop)}
                       className="flex-1 py-3 bg-navy-900 text-white hover:bg-gold-500 hover:text-navy-900 transition-colors font-semibold rounded-sm flex items-center justify-center gap-2"
                     >
                       <Heart className="h-4 w-4" />
                       Interesse
                     </button>
                   )}
                 </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LEAD CAPTURE MODAL (Small form) */}
      {isModalOpen && selectedProperty && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-navy-900/80 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-navy-900 p-4 flex justify-between items-center">
              <h3 className="text-white font-serif font-bold text-lg">Confirmar Interesse</h3>
              <button onClick={closeInterestModal} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6">
              <div className="mb-6 p-3 bg-slate-50 rounded border border-slate-100 text-sm text-slate-600">
                <span className="text-xs font-mono text-slate-400 block mb-1">Ref: {selectedProperty.id}</span>
                <span className="font-bold block text-navy-900 mb-1">{selectedProperty.condoName || 'Imóvel Exclusivo'}</span>
                <span className="block">{selectedProperty.region} • {selectedProperty.bedrooms} Quartos • {selectedProperty.area}m²</span>
                {selectedProperty.price && selectedProperty.price > 0 && (
                  <span className="block font-bold text-gold-600 mt-1">
                    {selectedProperty.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                )}
              </div>

              <form onSubmit={confirmInterest} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Seu Nome Completo</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <UserIcon className="h-4 w-4 text-slate-400" />
                    </div>
                    <input 
                      type="text" 
                      name="name"
                      required
                      value={contactForm.name}
                      onChange={handleContactChange}
                      placeholder="Digite seu nome"
                      className="w-full pl-9 p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Phone className="h-4 w-4 text-slate-400" />
                    </div>
                    <input 
                      type="tel" 
                      name="phone"
                      required
                      maxLength={15}
                      value={contactForm.phone}
                      onChange={handleContactChange}
                      placeholder="(21) 99999-9999"
                      className="w-full pl-9 p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-400 mt-2">
                  Ao confirmar, um de nossos gestores receberá seus dados imediatamente para iniciar o atendimento.
                </p>

                <button 
                  type="submit" 
                  className="w-full mt-4 py-3 bg-gold-500 hover:bg-gold-400 text-navy-900 font-bold rounded-sm shadow-md transition-colors flex items-center justify-center gap-2"
                >
                   Enviar Interesse
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* FULL DETAILS MODAL (Large View) */}
      {detailsProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-6 bg-navy-900/90 backdrop-blur-sm overflow-hidden">
           <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl h-full md:h-auto max-h-full flex flex-col md:flex-row overflow-hidden animate-in fade-in zoom-in duration-300">
              
              {/* Left Column: Image Gallery */}
              <div className="w-full md:w-3/5 bg-black flex flex-col relative h-[40vh] md:h-[80vh]">
                 <div className="flex-grow relative flex items-center justify-center bg-black/90">
                    <img 
                       src={detailsProperty.images[currentImageIndex]} 
                       alt={`Foto ${currentImageIndex + 1}`}
                       className="max-w-full max-h-full object-contain"
                    />
                    
                    {/* Arrows */}
                    {detailsProperty.images.length > 1 && (
                      <>
                        <button 
                           onClick={prevImage}
                           className="absolute left-2 md:left-4 p-2 rounded-full bg-black/50 text-white hover:bg-white/20 transition-colors"
                        >
                           <ChevronLeft className="h-6 w-6" />
                        </button>
                        <button 
                           onClick={nextImage}
                           className="absolute right-2 md:right-4 p-2 rounded-full bg-black/50 text-white hover:bg-white/20 transition-colors"
                        >
                           <ChevronRight className="h-6 w-6" />
                        </button>
                      </>
                    )}

                    {/* Counter Badge */}
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black/60 text-white px-3 py-1 rounded-full text-xs font-mono flex items-center gap-2">
                       <Camera className="h-3 w-3" />
                       {currentImageIndex + 1} / {detailsProperty.images.length}
                    </div>
                 </div>
              </div>

              {/* Right Column: Details */}
              <div className="w-full md:w-2/5 flex flex-col bg-white h-auto md:h-[80vh]">
                 {/* Header */}
                 <div className="p-5 border-b border-slate-100 flex justify-between items-start">
                    <div>
                       <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-navy-900 uppercase tracking-wider bg-gold-100 px-2 py-0.5 rounded-sm">
                              {detailsProperty.type}
                          </span>
                          <span className="text-xs font-mono text-slate-400">Ref: {detailsProperty.id}</span>
                       </div>
                       <h3 className="text-2xl font-serif font-bold text-navy-900 mt-2 leading-tight">
                          {detailsProperty.condoName || 'Oportunidade Exclusiva'}
                       </h3>
                       <p className="text-slate-500 text-sm flex items-center mt-1">
                          <MapPin className="h-3 w-3 mr-1" /> {detailsProperty.region}, Barra da Tijuca
                       </p>
                    </div>
                    <button onClick={closeDetails} className="p-1 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600">
                       <X className="h-6 w-6" />
                    </button>
                 </div>

                 {/* Scrollable Content */}
                 <div className="flex-grow overflow-y-auto p-6 space-y-6">
                    {/* Price */}
                    <div>
                       <p className="text-sm text-slate-500 font-medium uppercase tracking-wide">Valor de Venda</p>
                       <p className="text-3xl font-bold text-navy-900">
                          {detailsProperty.price && detailsProperty.price > 0 
                             ? detailsProperty.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) 
                             : 'Sob Consulta'}
                       </p>
                    </div>

                    {/* Fees (Condo & IPTU) - New Section */}
                    {(detailsProperty.condoFee || detailsProperty.iptu) && (
                       <div className="grid grid-cols-2 gap-4 border-t border-b border-slate-100 py-4">
                          {detailsProperty.condoFee ? (
                             <div>
                                <p className="text-xs text-slate-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                                   <Building className="h-3 w-3" /> Condomínio
                                </p>
                                <p className="text-sm font-semibold text-slate-700">
                                   {detailsProperty.condoFee.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                </p>
                             </div>
                          ) : <div />}
                          
                          {detailsProperty.iptu ? (
                             <div>
                                <p className="text-xs text-slate-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                                   <DollarSign className="h-3 w-3" /> IPTU
                                </p>
                                <p className="text-sm font-semibold text-slate-700">
                                   {detailsProperty.iptu.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                </p>
                             </div>
                          ) : <div />}
                       </div>
                    )}

                    {/* Specs Grid */}
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-slate-50 p-3 rounded border border-slate-100 text-center">
                          <BedDouble className="h-5 w-5 mx-auto text-gold-500 mb-1" />
                          <span className="block text-sm font-bold text-navy-900">{detailsProperty.bedrooms} Quartos</span>
                       </div>
                       <div className="bg-slate-50 p-3 rounded border border-slate-100 text-center">
                          <Ruler className="h-5 w-5 mx-auto text-gold-500 mb-1" />
                          <span className="block text-sm font-bold text-navy-900">{detailsProperty.area} m²</span>
                       </div>
                    </div>

                    {/* Description */}
                    <div>
                       <h4 className="font-bold text-navy-900 mb-2">Sobre o Imóvel</h4>
                       <div className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">
                          {detailsProperty.description || "Descrição detalhada disponível mediante contato com nossos gestores."}
                       </div>
                    </div>
                    
                    {detailsProperty.videoUrl && (
                       <a 
                          href={detailsProperty.videoUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 p-3 bg-red-50 text-red-700 border border-red-100 rounded-lg hover:bg-red-100 transition-colors group"
                       >
                          <div className="bg-red-600 text-white p-2 rounded-full group-hover:scale-110 transition-transform">
                             <Youtube className="h-4 w-4 fill-current" />
                          </div>
                          <div>
                             <span className="block font-bold text-sm">Tour Virtual Disponível</span>
                             <span className="text-xs">Clique para assistir ao vídeo no YouTube</span>
                          </div>
                       </a>
                    )}
                 </div>

                 {/* Footer Action */}
                 <div className="p-5 border-t border-slate-100 bg-slate-50">
                    <button 
                       onClick={() => openInterestModal(detailsProperty)}
                       className="w-full py-4 bg-navy-900 text-white font-bold rounded-sm hover:bg-gold-500 hover:text-navy-900 transition-colors shadow-lg flex items-center justify-center gap-2 text-lg"
                    >
                       <Heart className="h-5 w-5" />
                       Tenho Interesse
                    </button>
                    <p className="text-xs text-center text-slate-400 mt-2">
                       Entre em contato para agendar uma visita.
                    </p>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default BuyerPage;
