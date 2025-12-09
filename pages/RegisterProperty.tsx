
import React, { useState, useRef } from 'react';
import { PropertyType } from '../types';
import { addProperty } from '../services/storageService';
import { Upload, CheckCircle, Minus, Plus, Clock, Youtube, X, Image as ImageIcon, AlertTriangle, ArrowLeft, ArrowRight, GripHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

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
  // Remove non-digits
  const digits = value.replace(/\D/g, '');
  
  if (!digits) return '';
  
  // Convert to float (cents)
  const numberValue = Number(digits) / 100;
  
  return numberValue.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
};

const RegisterProperty: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [draggedItem, setDraggedItem] = useState<number | null>(null);
  
  const [formData, setFormData] = useState({
    type: PropertyType.APARTMENT,
    region: '',
    // condoName removed from UI, but we keep it in state if needed or just hardcode empty on submit
    price: '',
    condoFee: '', // New field
    iptu: '',     // New field
    videoUrl: '',
    bedrooms: 1,
    area: 0,
    description: '',
    ownerName: '',
    ownerPhone: '',
    images: [] as string[], // Store Base64 strings
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    if (name === 'ownerPhone') {
      const formatted = formatPhoneNumber(value);
      setFormData(prev => ({ ...prev, [name]: formatted }));
      return;
    }
    
    // Apply BRL Currency Mask to Price, CondoFee, and IPTU
    if (name === 'price' || name === 'condoFee' || name === 'iptu') {
       const formatted = formatCurrency(value);
       setFormData(prev => ({ ...prev, [name]: formatted }));
       return;
    }

    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleIncrement = (field: 'bedrooms' | 'area') => {
    setFormData(prev => ({
       ...prev,
       [field]: Number(prev[field]) + (field === 'area' ? 5 : 1)
    }));
  };

  const handleDecrement = (field: 'bedrooms' | 'area') => {
    setFormData(prev => ({
       ...prev,
       [field]: Math.max(0, Number(prev[field]) - (field === 'area' ? 5 : 1))
    }));
  };

  // Function to resize and convert image to Base64
  const processImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      // Basic validation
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
          // Resize logic to prevent LocalStorage overflow
          // Reduced dimensions to ensure 5 photos fit
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 700; 
          const MAX_HEIGHT = 700;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            // Compress to JPEG 0.6 quality (agressive compression for web)
            const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
            resolve(dataUrl);
          } else {
            reject(new Error("Erro ao processar contexto da imagem."));
          }
        };
        
        img.onerror = (err) => reject(new Error("Erro ao carregar a imagem."));
      };
      
      reader.onerror = (err) => reject(new Error("Erro na leitura do arquivo."));
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      // Increased limit to 10
      const remainingSlots = 10 - formData.images.length;
      
      if (remainingSlots <= 0) {
        alert("Você já atingiu o limite de 10 fotos.");
        return;
      }

      const filesToProcess = files.slice(0, remainingSlots);
      setLoading(true);

      try {
        // Process images one by one or in parallel
        const base64Images = await Promise.all(filesToProcess.map(processImage));
        
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, ...base64Images]
        }));
      } catch (error: any) {
        console.error("Erro ao processar imagens", error);
        alert(error.message || "Erro ao processar uma das imagens. Tente arquivos menores.");
      } finally {
        setLoading(false);
        // Reset input so same file can be selected again if deleted
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    }
  };

  const removeImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const moveImage = (index: number, direction: 'left' | 'right') => {
    const newImages = [...formData.images];
    const targetIndex = direction === 'left' ? index - 1 : index + 1;

    // Boundary checks
    if (targetIndex >= 0 && targetIndex < newImages.length) {
      // Swap elements
      [newImages[index], newImages[targetIndex]] = [newImages[targetIndex], newImages[index]];
      setFormData(prev => ({
        ...prev,
        images: newImages
      }));
    }
  };

  // --- Drag and Drop Logic ---
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedItem(index);
    // Required for Firefox
    e.dataTransfer.effectAllowed = 'move';
    // Optional: set a ghost image or styling
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault(); // Necessary to allow dropping
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    
    if (draggedItem === null || draggedItem === targetIndex) return;

    const newImages = [...formData.images];
    const itemToMove = newImages[draggedItem];
    
    // Remove from old position
    newImages.splice(draggedItem, 1);
    // Insert at new position
    newImages.splice(targetIndex, 0, itemToMove);

    setFormData(prev => ({ ...prev, images: newImages }));
    setDraggedItem(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Parse BRL string back to number
    const parseCurrency = (val: string) => {
       const clean = val.replace(/[^\d,]/g, '').replace(',', '.');
       return clean ? parseFloat(clean) : 0;
    };

    const finalPrice = parseCurrency(formData.price);
    const finalCondoFee = parseCurrency(formData.condoFee);
    const finalIptu = parseCurrency(formData.iptu);

    // Simulate network delay slightly for UX
    setTimeout(() => {
      try {
        addProperty({
          id: Date.now().toString(),
          ...formData,
          condoName: '', // Explicitly passing empty string as it was removed from UI
          price: finalPrice,
          condoFee: finalCondoFee,
          iptu: finalIptu,
          bedrooms: Number(formData.bedrooms),
          area: Number(formData.area),
          status: 'PENDING',
          images: formData.images.length > 0 ? formData.images : ['https://via.placeholder.com/800x600?text=Sem+Foto'], // Fallback if user deletes all
          createdAt: Date.now(),
        });

        // Trigger RED notification for New Property
        localStorage.setItem('NOTIFY_PROPERTY', 'true');
        window.dispatchEvent(new Event('notify-property'));

        setLoading(false);
        setSuccess(true);
        setTimeout(() => navigate('/'), 6000);

      } catch (error: any) {
        setLoading(false);
        console.error("Erro ao salvar:", error);
        
        // Handle Storage Quota Exceeded specifically
        if (error.name === 'QuotaExceededError' || error.code === 22) {
          alert("Erro: Espaço de armazenamento cheio! O navegador não permite salvar mais dados.\n\nSugestão: Tente enviar menos fotos ou remova imóveis antigos no painel de gestão.");
        } else {
          alert("Ocorreu um erro inesperado ao salvar o imóvel. Tente novamente.");
        }
      }
    }, 1000);
  };

  if (success) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 bg-slate-50">
        <div className="bg-white p-8 rounded-lg shadow-xl text-center max-w-md">
          <div className="flex justify-center mb-4">
             <div className="relative">
                <CheckCircle className="h-16 w-16 text-green-500" />
                <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-1">
                   <Clock className="h-6 w-6 text-gold-500" />
                </div>
             </div>
          </div>
          <h2 className="text-2xl font-serif font-bold text-navy-900 mb-2">Cadastro Realizado!</h2>
          <p className="text-slate-600 mb-4 font-medium">
            Seu imóvel foi enviado para nossa base e está <span className="text-gold-600 font-bold">pendente de avaliação</span>.
          </p>
          <p className="text-sm text-slate-500 mb-6 bg-slate-50 p-4 rounded border border-slate-100">
            Nossa equipe de gestores analisará as informações em breve para autorizar a publicação e garantir a qualidade do portfólio.
          </p>
          <p className="text-xs text-slate-400">Você será redirecionado para a página inicial...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-serif font-bold text-navy-900">Cadastrar Imóvel</h2>
        <p className="text-slate-500 mt-2">Preencha os dados abaixo para disponibilizar seu imóvel para nossa base exclusiva.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-lg p-8 border border-slate-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Basic Info */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-navy-800 border-b pb-2">Detalhes do Imóvel</h3>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Imóvel</label>
              <select 
                name="type" 
                value={formData.type} 
                onChange={handleInputChange}
                className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 focus:border-transparent bg-white"
              >
                {Object.values(PropertyType).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Região / Localização</label>
              <input 
                type="text" 
                name="region" 
                placeholder="Ex: Jardim Oceânico"
                value={formData.region}
                onChange={handleInputChange}
                required
                className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
              />
            </div>

            {/* Financials Block */}
            <div className="p-4 bg-slate-50 rounded border border-slate-100 space-y-3">
                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1">Valor de Venda</label>
                  <input 
                    type="text" 
                    name="price" 
                    value={formData.price}
                    onChange={handleInputChange}
                    placeholder="R$ 0,00"
                    className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                   <div>
                     <label className="block text-xs font-semibold text-slate-600 mb-1">Condomínio</label>
                     <input 
                       type="text" 
                       name="condoFee" 
                       value={formData.condoFee}
                       onChange={handleInputChange}
                       placeholder="R$ 0,00"
                       className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white text-sm"
                     />
                   </div>
                   <div>
                     <label className="block text-xs font-semibold text-slate-600 mb-1">IPTU</label>
                     <input 
                       type="text" 
                       name="iptu" 
                       value={formData.iptu}
                       onChange={handleInputChange}
                       placeholder="R$ 0,00"
                       className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white text-sm"
                     />
                   </div>
                </div>
            </div>

            {/* Video Link Field */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                Link do Vídeo (YouTube) <span className="text-slate-400 font-normal ml-1">(Opcional)</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Youtube className="h-4 w-4 text-slate-400" />
                </div>
                <input 
                  type="url" 
                  name="videoUrl" 
                  value={formData.videoUrl} 
                  onChange={handleInputChange} 
                  placeholder="https://youtube.com/..." 
                  className="w-full pl-9 p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Quartos</label>
                <div className="flex items-center border border-slate-300 rounded-sm bg-white focus-within:ring-2 focus-within:ring-navy-900 shadow-sm">
                   <button type="button" onClick={() => handleDecrement('bedrooms')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors">
                      <Minus className="h-4 w-4" />
                   </button>
                   <input 
                      type="number" 
                      name="bedrooms" 
                      min="0"
                      value={formData.bedrooms}
                      onChange={handleInputChange}
                      required
                      className="w-full p-2 text-center border-none focus:ring-0 bg-transparent appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                   />
                   <button type="button" onClick={() => handleIncrement('bedrooms')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors">
                      <Plus className="h-4 w-4" />
                   </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Área (m²)</label>
                <div className="flex items-center border border-slate-300 rounded-sm bg-white focus-within:ring-2 focus-within:ring-navy-900 shadow-sm">
                   <button type="button" onClick={() => handleDecrement('area')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-r border-slate-200 transition-colors">
                      <Minus className="h-4 w-4" />
                   </button>
                   <input 
                      type="number" 
                      name="area" 
                      min="0"
                      value={formData.area || ''}
                      onChange={handleInputChange}
                      required
                      placeholder="0"
                      className="w-full p-2 text-center border-none focus:ring-0 bg-transparent appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                   />
                   <button type="button" onClick={() => handleIncrement('area')} className="p-2.5 hover:bg-slate-50 text-navy-900 border-l border-slate-200 transition-colors">
                      <Plus className="h-4 w-4" />
                   </button>
                </div>
              </div>
            </div>
          </div>

          {/* Personal Info */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-navy-800 border-b pb-2">Dados do Proprietário</h3>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nome</label>
              <input 
                type="text" 
                name="ownerName" 
                value={formData.ownerName}
                onChange={handleInputChange}
                required
                className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
              <input 
                type="tel" 
                name="ownerPhone" 
                placeholder="(21) 99999-9999"
                value={formData.ownerPhone}
                onChange={handleInputChange}
                required
                maxLength={15}
                className="w-full p-2 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white"
              />
            </div>

            <div className="pt-4">
               {/* Hidden Input for Files */}
               <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  className="hidden" 
                  multiple 
                  accept="image/*"
               />

               <div 
                  onClick={() => formData.images.length < 10 && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer bg-white group ${
                     formData.images.length >= 10 
                       ? 'border-green-200 bg-green-50 cursor-default' 
                       : 'border-slate-300 hover:bg-slate-50 hover:border-gold-500'
                  }`}
               >
                  {loading ? (
                    <div className="flex flex-col items-center">
                       <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy-900 mb-2"></div>
                       <p className="text-sm text-slate-500">Otimizando imagens...</p>
                    </div>
                  ) : formData.images.length >= 10 ? (
                    <>
                      <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                      <p className="text-sm text-green-700 font-bold">Limite de 10 fotos atingido!</p>
                      <p className="text-xs text-green-600">Arraste para ordenar ou remova para trocar.</p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2 group-hover:text-gold-500 transition-colors" />
                      <p className="text-sm text-slate-600 font-medium">Clique para adicionar fotos</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {formData.images.length}/10 imagens selecionadas
                      </p>
                    </>
                  )}
               </div>

               {/* Image Preview Grid - Enhanced */}
               {formData.images.length > 0 && (
                 <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
                    {formData.images.map((img, index) => (
                      <div 
                        key={index} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDrop={(e) => handleDrop(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`relative aspect-square rounded-lg overflow-hidden border-2 shadow-sm group bg-slate-100 cursor-move transition-all duration-200 ${
                           draggedItem === index 
                             ? 'opacity-40 border-gold-500 scale-95' 
                             : 'border-slate-200 hover:border-gold-300'
                        }`}
                      >
                         <img src={img} alt={`Foto ${index + 1}`} className="w-full h-full object-cover pointer-events-none" />
                         
                         {/* Drag Handle Indicator (Visual cue) */}
                         <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white opacity-0 group-hover:opacity-40 pointer-events-none transition-opacity">
                            <GripHorizontal className="h-8 w-8 drop-shadow-lg" />
                         </div>

                         {/* Delete Button (Small X Top Right) */}
                         <button 
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-transform active:scale-95 z-20"
                            title="Remover foto"
                         >
                            <X className="h-3 w-3" />
                         </button>

                         {/* Controls Container (Moved to Bottom Right) */}
                         <div className="absolute bottom-1 right-1 flex gap-1 z-10">
                            {/* Move Left */}
                            {index > 0 && (
                              <button 
                                type="button"
                                onClick={() => moveImage(index, 'left')}
                                className="bg-white/90 text-navy-900 rounded-full p-1.5 shadow-md hover:bg-white hover:text-gold-500 transition-colors"
                                title="Mover para esquerda"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                            )}

                            {/* Move Right */}
                            {index < formData.images.length - 1 && (
                              <button 
                                type="button"
                                onClick={() => moveImage(index, 'right')}
                                className="bg-white/90 text-navy-900 rounded-full p-1.5 shadow-md hover:bg-white hover:text-gold-500 transition-colors"
                                title="Mover para direita"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                         </div>

                         {/* Photo Number Label */}
                         <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm pointer-events-none">
                            #{index + 1}
                         </div>
                      </div>
                    ))}
                 </div>
               )}
            </div>
          </div>
        </div>

        {/* Description Section (Manual Only) */}
        <div className="mb-8">
          <div className="mb-2">
             <label className="block text-sm font-medium text-slate-700">Descrição do Imóvel</label>
          </div>
          <textarea 
            name="description"
            rows={5}
            maxLength={280}
            value={formData.description}
            onChange={handleInputChange}
            placeholder="Descreva os detalhes do imóvel..."
            className="w-full p-3 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 bg-white resize-none"
          ></textarea>
          <div className="text-right text-xs text-slate-400 mt-1">
             {formData.description.length}/280
          </div>
        </div>

        <div className="bg-amber-50 border-l-4 border-gold-500 p-4 mb-8">
          <p className="text-sm text-amber-900">
            <strong>Aviso:</strong> A Barra Business Imóveis atua com intermediação exclusiva. Ao cadastrar, você concorda em ser contatado por um de nossos gestores.
          </p>
        </div>

        <div className="text-right">
          <button 
            type="submit" 
            disabled={loading}
            className="px-8 py-3 bg-navy-900 hover:bg-navy-800 text-white font-semibold rounded-sm shadow-lg transition-colors disabled:opacity-50"
          >
            {loading ? 'Processando...' : 'Finalizar Cadastro'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RegisterProperty;
