
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProperties, getInterests, getMatches, getUsers, addUser, removeUser, removeProperty, updateProperty, updateMatchStatus, togglePropertyFeatured, updatePropertyStatus, updateInterestStatus } from '../services/storageService';
import { logout, getCurrentUser } from '../services/authService';
import { Property, BuyerInterest, LeadMatch, User, PropertyType } from '../types';
import { Users, Home, Link as LinkIcon, LogOut, Shield, Plus, Trash2, Eye, CheckCircle, Star, Clock, ThumbsUp, MessageSquare, X, Save, History, AlertTriangle, Archive, RotateCcw, Edit, Youtube, Upload, Image as ImageIcon, GripHorizontal, ExternalLink, Briefcase, Mail, Phone, UserPlus, Key } from 'lucide-react';

// Helpers (Same as RegisterProperty to ensure consistency)
const formatPhoneNumber = (value: string) => {
  const numbers = value.replace(/\D/g, '').slice(0, 11);
  if (!numbers) return '';
  if (numbers.length <= 2) return `(${numbers}`;
  if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
  return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`;
};

const formatCurrency = (value: string | number) => {
  const strValue = String(value);
  const digits = strValue.replace(/\D/g, '');
  if (!digits) return '';
  const numberValue = Number(digits) / 100;
  return numberValue.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
};

// Image Processing Helper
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
          const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
          resolve(dataUrl);
        } else {
          reject(new Error("Erro ao processar contexto da imagem."));
        }
      };
      img.onerror = () => reject(new Error("Erro ao carregar a imagem."));
    };
    reader.onerror = () => reject(new Error("Erro na leitura do arquivo."));
  });
};

const Backoffice: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const [activeTab, setActiveTab] = useState<'PROPERTIES' | 'INACTIVE_PROPERTIES' | 'INTERESTS' | 'PARTNERS' | 'MATCHES' | 'TEAM'>('MATCHES');
  const [hasNewLeadNotification, setHasNewLeadNotification] = useState(false);
  const [hasNewPropertyNotification, setHasNewPropertyNotification] = useState(false);
  
  const [data, setData] = useState<{
    properties: Property[];
    interests: BuyerInterest[];
    matches: LeadMatch[];
    users: User[];
  }>({ properties: [], interests: [], matches: [], users: [] });

  // Team Management State
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '' });
  const [teamError, setTeamError] = useState('');
  const [teamSuccess, setTeamSuccess] = useState('');

  // Partner Approval State
  const [approvePartnerModal, setApprovePartnerModal] = useState<BuyerInterest | null>(null);
  // Removed newPartnerPass state as it is now automatic

  // Lead Observation Modal State
  const [isObsModalOpen, setIsObsModalOpen] = useState(false);
  
  // Property Deletion State
  const [propertyToDelete, setPropertyToDelete] = useState<Property | null>(null);

  // Property Edit State
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [editFormPrice, setEditFormPrice] = useState(''); 
  const [editFormCondo, setEditFormCondo] = useState('');
  const [editFormIptu, setEditFormIptu] = useState('');
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [draggedEditItem, setDraggedEditItem] = useState<number | null>(null);

  // Unified ID handling for both Leads (Interests) and Clients (Matches)
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedEntityType, setSelectedEntityType] = useState<'INTEREST' | 'MATCH'>('INTEREST');
  
  const [observationText, setObservationText] = useState(''); 
  const [existingHistory, setExistingHistory] = useState(''); 

  const loadData = () => {
    setData({
      properties: getProperties().sort((a, b) => b.createdAt - a.createdAt),
      interests: getInterests().sort((a, b) => b.createdAt - a.createdAt),
      matches: getMatches().sort((a, b) => b.createdAt - a.createdAt),
      users: getUsers(),
    });
    
    setHasNewLeadNotification(localStorage.getItem('NOTIFY_LEAD') === 'true');
    setHasNewPropertyNotification(localStorage.getItem('NOTIFY_PROPERTY') === 'true');
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000); 
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleTabClick = (tab: 'PROPERTIES' | 'INACTIVE_PROPERTIES' | 'INTERESTS' | 'PARTNERS' | 'MATCHES' | 'TEAM') => {
    setActiveTab(tab);
    
    // Clear lead notification if clicking on Interests or Partners (as both are stored as "Interests" currently)
    if (tab === 'INTERESTS' || tab === 'MATCHES' || tab === 'PARTNERS') {
      localStorage.removeItem('NOTIFY_LEAD');
      setHasNewLeadNotification(false);
    }

    if (tab === 'PROPERTIES') {
      localStorage.removeItem('NOTIFY_PROPERTY');
      setHasNewPropertyNotification(false);
    }
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError('');
    setTeamSuccess('');
    try {
      addUser({
        id: Date.now().toString(),
        name: newUser.name,
        email: newUser.email,
        password: newUser.password,
        role: 'MANAGER',
        createdAt: Date.now(),
      });
      setTeamSuccess('Gestor cadastrado com sucesso!');
      setNewUser({ name: '', email: '', password: '' });
      setData(prev => ({ ...prev, users: getUsers() }));
    } catch (err: any) {
      setTeamError(err.message || 'Erro ao cadastrar usuário');
    }
  };

  const handleRemoveUser = (userId: string) => {
    if(window.confirm("Tem certeza que deseja remover este usuário?")) {
      try {
        removeUser(userId);
        setData(prev => ({ ...prev, users: getUsers() }));
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  // --- Partner Approval Logic ---
  const handleApprovePartner = (e: React.FormEvent) => {
      e.preventDefault();
      if (!approvePartnerModal) return;

      const generatedPassword = approvePartnerModal.creci || '123456';

      try {
          // 1. Create User
          addUser({
              id: Date.now().toString(),
              name: approvePartnerModal.buyerName,
              email: approvePartnerModal.email || '',
              password: generatedPassword, // Password is automatically the CRECI
              role: 'PARTNER',
              creci: approvePartnerModal.creci,
              phone: approvePartnerModal.buyerPhone,
              createdAt: Date.now()
          });

          // 2. Mark Interest as Contacted/Approved (or essentially "Done")
          updateInterestStatus(approvePartnerModal.id, 'CONTACTED', `Parceiro Aprovado. Senha gerada: ${generatedPassword}`);

          alert(`Parceiro aprovado com sucesso!\n\nLogin: ${approvePartnerModal.email}\nSenha: ${generatedPassword}`);
          setApprovePartnerModal(null);
          loadData(); // Refresh list

      } catch (error: any) {
          alert(error.message || "Erro ao aprovar parceiro.");
      }
  };

  const handleRequestRemoveProperty = (property: Property) => {
    setPropertyToDelete(property);
  };

  const confirmDeleteProperty = () => {
    if (propertyToDelete) {
      if (propertyToDelete.status === 'INACTIVE') {
        removeProperty(propertyToDelete.id);
        setData(prev => ({
          ...prev,
          properties: prev.properties.filter(p => p.id !== propertyToDelete.id)
        }));
      } else {
        updatePropertyStatus(propertyToDelete.id, 'INACTIVE');
        setData(prev => ({
           ...prev,
           properties: prev.properties.map(p => 
             p.id === propertyToDelete.id ? { ...p, status: 'INACTIVE' } : p
           )
        }));
      }
      setPropertyToDelete(null);
    }
  };

  const handleReactivateProperty = (propertyId: string) => {
    updatePropertyStatus(propertyId, 'PENDING');
    setData(prev => ({
       ...prev,
       properties: prev.properties.map(p => 
         p.id === propertyId ? { ...p, status: 'PENDING' } : p
       )
    }));
  };

  const openEditModal = (property: Property) => {
    setEditingProperty(property);
    setEditFormPrice(
      property.price 
        ? property.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) 
        : ''
    );
    setEditFormCondo(
      property.condoFee 
        ? property.condoFee.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) 
        : ''
    );
    setEditFormIptu(
      property.iptu 
        ? property.iptu.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) 
        : ''
    );
  };

  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    if (!editingProperty) return;

    const { name, value } = e.target;

    if (name === 'price') {
      const formatted = formatCurrency(value);
      setEditFormPrice(formatted);
      return;
    }

    if (name === 'condoFee') {
      const formatted = formatCurrency(value);
      setEditFormCondo(formatted);
      return;
    }

    if (name === 'iptu') {
      const formatted = formatCurrency(value);
      setEditFormIptu(formatted);
      return;
    }

    if (name === 'ownerPhone') {
      const formatted = formatPhoneNumber(value);
      setEditingProperty({ ...editingProperty, [name]: formatted });
      return;
    }

    setEditingProperty({ ...editingProperty, [name]: value });
  };

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0 && editingProperty) {
      const files = Array.from(e.target.files);
      const remainingSlots = 10 - editingProperty.images.length;
      
      if (remainingSlots <= 0) {
        alert("Limite de 10 fotos atingido. Remova algumas antes de adicionar.");
        return;
      }

      const filesToProcess = files.slice(0, remainingSlots);
      setImageProcessing(true);

      try {
        const base64Images = await Promise.all(filesToProcess.map(processImage));
        setEditingProperty(prev => prev ? ({
          ...prev,
          images: [...prev.images, ...base64Images]
        }) : null);

      } catch (error: any) {
        console.error("Erro ao processar imagens", error);
        alert(error.message || "Erro ao processar imagens.");
      } finally {
        setImageProcessing(false);
        if (editFileInputRef.current) editFileInputRef.current.value = '';
      }
    }
  };

  const removeEditImage = (index: number) => {
    if (editingProperty) {
      setEditingProperty(prev => prev ? ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index)
      }) : null);
    }
  };

  const handleEditDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedEditItem(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleEditDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleEditDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    if (draggedEditItem === null || draggedEditItem === targetIndex || !editingProperty) return;

    const newImages = [...editingProperty.images];
    const itemToMove = newImages[draggedEditItem];
    newImages.splice(draggedEditItem, 1);
    newImages.splice(targetIndex, 0, itemToMove);

    setEditingProperty(prev => prev ? ({ ...prev, images: newImages }) : null);
    setDraggedEditItem(null);
  };

  const handleEditDragEnd = () => {
    setDraggedEditItem(null);
  };

  const saveEditProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProperty) {
      const parseCurrency = (val: string) => {
        const clean = val.replace(/[^\d,]/g, '').replace(',', '.');
        return clean ? parseFloat(clean) : 0;
      };

      const finalPrice = parseCurrency(editFormPrice);
      const finalCondo = parseCurrency(editFormCondo);
      const finalIptu = parseCurrency(editFormIptu);

      const finalProperty = {
        ...editingProperty,
        price: finalPrice,
        condoFee: finalCondo,
        iptu: finalIptu,
        bedrooms: Number(editingProperty.bedrooms),
        area: Number(editingProperty.area),
        images: editingProperty.images.length > 0 ? editingProperty.images : ['https://via.placeholder.com/800x600?text=Sem+Foto'],
      };

      try {
        updateProperty(finalProperty);
        setData(prev => ({
          ...prev,
          properties: prev.properties.map(p => 
            p.id === finalProperty.id ? finalProperty : p
          )
        }));
        setEditingProperty(null);
      } catch (error: any) {
         if (error.name === 'QuotaExceededError' || error.code === 22) {
           alert("Erro: Espaço de armazenamento cheio! Tente reduzir o número de fotos.");
         } else {
           alert("Erro ao salvar alterações.");
         }
      }
    }
  };

  const handleToggleFeatured = (e: React.MouseEvent, property: Property) => {
    e.stopPropagation();
    if (property.status !== 'APPROVED') {
      alert("Atenção: O imóvel precisa ser APROVADO antes de ir para os destaques.");
      return;
    }
    togglePropertyFeatured(property.id);
    const updatedProps = data.properties.map(p => 
      p.id === property.id ? { ...p, isFeatured: !p.isFeatured } : p
    );
    setData(prev => ({ ...prev, properties: updatedProps }));
  };

  const handleApproveProperty = (e: React.MouseEvent, propertyId: string) => {
    e.stopPropagation();
    updatePropertyStatus(propertyId, 'APPROVED');
    const updatedProps = data.properties.map(p => 
      p.id === propertyId ? { ...p, status: 'APPROVED' } : p
    );
    // @ts-ignore
    setData(prev => ({ ...prev, properties: updatedProps }));
  };

  const openObservationModal = (item: BuyerInterest | LeadMatch, type: 'INTEREST' | 'MATCH') => {
    setSelectedEntityId(item.id);
    setSelectedEntityType(type);
    setExistingHistory(item.notes || '');
    const now = new Date();
    setObservationText(`${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} - `);
    setIsObsModalOpen(true);
  };

  const saveObservation = () => {
    if (selectedEntityId) {
      const finalNotes = existingHistory ? `${existingHistory}\n\n${observationText}` : observationText;

      if (selectedEntityType === 'INTEREST') {
         updateInterestStatus(selectedEntityId, 'CONTACTED', finalNotes);
         setData(prev => ({
            ...prev,
            interests: prev.interests.map(i => i.id === selectedEntityId ? { ...i, status: 'CONTACTED', notes: finalNotes } : i)
         }));
      } else {
         updateMatchStatus(selectedEntityId, 'CONTACTED', finalNotes);
         setData(prev => ({
            ...prev,
            matches: prev.matches.map(m => m.id === selectedEntityId ? { ...m, status: 'CONTACTED', notes: finalNotes } : m)
         }));
      }
      setIsObsModalOpen(false);
      setSelectedEntityId(null);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PENDING': return 'Pendente';
      case 'CONTACTED': return 'Atendido';
      case 'CLOSED': return 'Fechado';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'CONTACTED': return 'bg-green-100 text-green-800';
      case 'CLOSED': return 'bg-slate-200 text-slate-800';
      default: return 'bg-slate-100 text-slate-800';
    }
  };

  const getPropStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING': 
        return <span className="flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-800 px-2 py-1 rounded-full border border-amber-200"><Clock className="h-3 w-3" /> Pendente</span>;
      case 'APPROVED': 
        return <span className="flex items-center gap-1 text-xs font-bold bg-green-100 text-green-800 px-2 py-1 rounded-full border border-green-200"><CheckCircle className="h-3 w-3" /> Publicado</span>;
      case 'INACTIVE': 
        return <span className="flex items-center gap-1 text-xs font-bold bg-slate-100 text-slate-500 px-2 py-1 rounded-full border border-slate-200"><Archive className="h-3 w-3" /> Inativo</span>;
      default: 
        return <span className="text-xs">{status}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-serif font-bold text-navy-900">Painel de Gestão</h1>
            <div className="mt-1 flex items-center gap-2">
               <span className={`text-xs font-bold px-3 py-1 rounded-full ${currentUser?.role === 'ADMIN' ? 'bg-gold-500 text-navy-900' : 'bg-slate-200 text-slate-600'}`}>
                 {currentUser?.role === 'ADMIN' ? 'ADMINISTRADOR' : 'GESTOR'}
               </span>
               <span className="text-xs text-slate-500">Olá, {currentUser?.name}</span>
            </div>
          </div>
          
          <button 
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 text-slate-500 hover:text-red-600 text-sm font-semibold transition-colors px-4 py-2 rounded-sm hover:bg-slate-200"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </header>

        <div className="flex flex-wrap space-x-2 md:space-x-4 mb-6 border-b border-slate-200 pb-1 overflow-x-auto">
          <button 
            type="button"
            onClick={() => handleTabClick('MATCHES')}
            className={`relative pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'MATCHES' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
          >
            <LinkIcon className="h-4 w-4" /> Cliente
            {hasNewLeadNotification && (
               <span className="absolute top-0 right-1 flex h-2.5 w-2.5">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
               </span>
            )}
          </button>
          <button 
            type="button"
            onClick={() => handleTabClick('PROPERTIES')}
            className={`relative pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'PROPERTIES' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
          >
            <Home className="h-4 w-4" /> Imóveis
            {hasNewPropertyNotification && (
               <span className="absolute top-0 right-1 flex h-2.5 w-2.5">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
               </span>
            )}
          </button>
          <button 
            type="button"
            onClick={() => handleTabClick('INACTIVE_PROPERTIES')}
            className={`relative pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'INACTIVE_PROPERTIES' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
          >
            <Archive className="h-4 w-4" /> Inativos
          </button>
          <button 
            type="button"
            onClick={() => handleTabClick('INTERESTS')}
            className={`relative pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'INTERESTS' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
          >
            <Users className="h-4 w-4" /> Leads
            {hasNewLeadNotification && (
               <span className="absolute top-0 right-1 flex h-2.5 w-2.5">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
               </span>
            )}
          </button>
          <button 
            type="button"
            onClick={() => handleTabClick('PARTNERS')}
            className={`relative pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'PARTNERS' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
          >
            <Briefcase className="h-4 w-4" /> Parceiros
            {hasNewLeadNotification && (
               <span className="absolute top-0 right-1 flex h-2.5 w-2.5">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
               </span>
            )}
          </button>
          {currentUser?.role === 'ADMIN' && (
            <button 
              type="button"
              onClick={() => handleTabClick('TEAM')}
              className={`pb-2 px-4 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === 'TEAM' ? 'border-b-2 border-gold-500 text-navy-900' : 'text-slate-500'}`}
            >
              <Shield className="h-4 w-4" /> Equipe
            </button>
          )}
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          {/* TAB: MATCHES (Cliente) */}
          {activeTab === 'MATCHES' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-4">Status</th>
                    <th className="p-4">Interessado</th>
                    <th className="p-4">Contato</th>
                    <th className="p-4">Imóvel (ID)</th>
                    <th className="p-4">Data</th>
                    <th className="p-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.matches.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">Nenhuma interação registrada ainda.</td></tr>
                  ) : (
                    data.matches.map(match => (
                      <tr key={match.id} className="hover:bg-slate-50">
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(match.status)}`}>
                            {getStatusLabel(match.status)}
                          </span>
                        </td>
                        <td className="p-4 font-medium text-navy-900">{match.buyerName}</td>
                        <td className="p-4">{match.buyerContact}</td>
                        <td className="p-4 font-mono text-xs">
                          <button
                            onClick={() => navigate('/comprar', { state: { propertyId: match.propertyId, isPreview: true } })}
                            className="text-blue-500 hover:text-blue-700 hover:underline transition-colors flex items-center gap-1"
                            title="Ver imóvel de interesse"
                          >
                            {match.propertyId}
                            <ExternalLink size={10} />
                          </button>
                        </td>
                        <td className="p-4 text-slate-400">{new Date(match.createdAt).toLocaleDateString()}</td>
                        <td className="p-4">
                            <button
                                type="button"
                                onClick={() => openObservationModal(match, 'MATCH')}
                                className="flex items-center gap-1 text-navy-900 hover:text-gold-500 transition-colors"
                                title="Marcar como Atendido / Ver Observações"
                            >
                                <CheckCircle className={`h-5 w-5 ${match.status === 'CONTACTED' ? 'fill-green-100 text-green-600' : ''}`} />
                            </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: PROPERTIES (ACTIVE) */}
          {activeTab === 'PROPERTIES' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-4">Status</th>
                    <th className="p-4">Ref.</th>
                    <th className="p-4">Tipo</th>
                    <th className="p-4">Localização</th>
                    <th className="p-4">Valor</th>
                    <th className="p-4">Proprietário</th>
                    <th className="p-4">Telefone</th>
                    <th className="p-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.properties.filter(p => p.status !== 'INACTIVE').length === 0 ? (
                    <tr><td colSpan={8} className="p-8 text-center text-slate-400">Nenhum imóvel ativo.</td></tr>
                  ) : (
                    data.properties.filter(p => p.status !== 'INACTIVE').map(prop => (
                      <tr key={prop.id} className={`hover:bg-slate-50 ${prop.status === 'PENDING' ? 'bg-amber-50/50' : ''}`}>
                        <td className="p-4">
                          {getPropStatusBadge(prop.status)}
                        </td>
                        <td className="p-4 font-mono text-xs">
                          <button
                            onClick={() => navigate('/comprar', { state: { propertyId: prop.id, isPreview: true } })}
                            className="text-blue-500 hover:text-blue-700 hover:underline transition-colors flex items-center gap-1"
                            title="Abrir página do anúncio"
                          >
                            {prop.id}
                            <ExternalLink size={10} />
                          </button>
                        </td>
                        <td className="p-4">{prop.type}</td>
                        <td className="p-4">{prop.region} - {prop.condoName}</td>
                        <td className="p-4 font-semibold text-navy-900">
                          {prop.price ? prop.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}
                        </td>
                        <td className="p-4 text-navy-900 font-medium">{prop.ownerName}</td>
                        <td className="p-4">{prop.ownerPhone}</td>
                        <td className="p-4 flex items-center gap-2">
                          
                          {prop.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={(e) => handleApproveProperty(e, prop.id)}
                              className="text-green-600 hover:text-green-800 bg-green-100 hover:bg-green-200 p-2 rounded-full transition-all shadow-sm cursor-pointer border border-green-200"
                              title="Validar Cadastro (Publicar)"
                            >
                              <ThumbsUp className="h-4 w-4 pointer-events-none" />
                            </button>
                          )}

                          <button 
                             type="button"
                             onClick={() => openEditModal(prop)}
                             className="text-slate-500 hover:text-navy-900 bg-slate-100 hover:bg-slate-200 p-2 rounded-full transition-colors"
                             title="Editar Imóvel"
                          >
                             <Edit className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleToggleFeatured(e, prop)}
                            className={`transition-colors focus:outline-none p-1 rounded-full
                              ${prop.status === 'APPROVED' 
                                ? 'cursor-pointer hover:bg-slate-100' 
                                : 'opacity-30 cursor-not-allowed grayscale'
                              }`}
                            title={prop.status !== 'APPROVED' ? "Valide o cadastro primeiro" : (prop.isFeatured ? "Remover Destaque" : "Adicionar aos Destaques")}
                          >
                            <Star className={`h-5 w-5 pointer-events-none ${prop.isFeatured ? 'fill-gold-500 text-gold-500' : 'text-slate-300 hover:text-gold-500'}`} />
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => navigate('/comprar', { state: { propertyId: prop.id, isPreview: true } })}
                            className="text-blue-400 hover:text-blue-600 transition-colors p-1"
                            title="Visualizar Imóvel (Preview)"
                          >
                            <Eye className="h-5 w-5 pointer-events-none" />
                          </button>
                          
                          <button 
                            type="button"
                            onClick={() => handleRequestRemoveProperty(prop)}
                            className="text-red-400 hover:text-red-600 transition-colors p-1"
                            title="Enviar para Inativos"
                          >
                            <Trash2 className="h-5 w-5 pointer-events-none" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: INACTIVE PROPERTIES */}
          {activeTab === 'INACTIVE_PROPERTIES' && (
            <div className="overflow-x-auto">
              <div className="bg-slate-50 p-4 border-b border-slate-200">
                <p className="text-sm text-slate-500 flex items-center gap-2">
                   <Archive className="h-4 w-4" />
                   Estes imóveis não estão visíveis no site. Reative-os para voltarem para validação.
                </p>
              </div>
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-4">Status</th>
                    <th className="p-4">Ref.</th>
                    <th className="p-4">Tipo</th>
                    <th className="p-4">Localização</th>
                    <th className="p-4">Valor</th>
                    <th className="p-4">Proprietário</th>
                    <th className="p-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.properties.filter(p => p.status === 'INACTIVE').length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">Nenhum imóvel inativo.</td></tr>
                  ) : (
                    data.properties.filter(p => p.status === 'INACTIVE').map(prop => (
                      <tr key={prop.id} className="hover:bg-slate-50 opacity-75">
                        <td className="p-4">
                          {getPropStatusBadge(prop.status)}
                        </td>
                        <td className="p-4 font-mono text-xs">
                          <button
                             onClick={() => navigate('/comprar', { state: { propertyId: prop.id, isPreview: true } })}
                             className="text-blue-500 hover:text-blue-700 hover:underline transition-colors flex items-center gap-1"
                             title="Abrir prévia do anúncio"
                          >
                             {prop.id}
                             <ExternalLink size={10} />
                          </button>
                        </td>
                        <td className="p-4">{prop.type}</td>
                        <td className="p-4">{prop.region} - {prop.condoName}</td>
                        <td className="p-4 font-semibold text-slate-600">
                          {prop.price ? prop.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}
                        </td>
                        <td className="p-4 text-slate-600 font-medium">{prop.ownerName}</td>
                        <td className="p-4 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleReactivateProperty(prop.id)}
                            className="text-green-600 hover:text-green-800 bg-green-50 hover:bg-green-100 px-3 py-1 rounded-full transition-all shadow-sm border border-green-200 flex items-center gap-1 text-xs font-bold"
                            title="Reativar para Validação"
                          >
                            <RotateCcw className="h-3 w-3" /> Reativar
                          </button>
                          
                          <button 
                            type="button"
                            onClick={() => handleRequestRemoveProperty(prop)}
                            className="text-red-400 hover:text-red-600 transition-colors p-1"
                            title="Excluir Definitivamente"
                          >
                            <Trash2 className="h-5 w-5 pointer-events-none" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: INTERESTS (Leads - BUYERS ONLY) */}
          {activeTab === 'INTERESTS' && (
             <div className="overflow-x-auto">
             <table className="w-full text-left text-sm text-slate-600">
               <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                 <tr>
                   <th className="p-4">Status</th>
                   <th className="p-4">Tipo</th>
                   <th className="p-4">Nome</th>
                   <th className="p-4">Detalhes</th>
                   <th className="p-4">Contato</th>
                   <th className="p-4">Ação</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {/* FILTER OUT PARTNERS */}
                 {data.interests.filter(i => !i.isPartnerRequest).length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">Nenhum lead de comprador registrado.</td></tr>
                 ) : (
                    data.interests.filter(i => !i.isPartnerRequest).map(int => (
                      <tr key={int.id} className={`hover:bg-slate-50 ${int.status === 'NEW' ? 'bg-green-50/30' : ''}`}>
                        <td className="p-4">
                            {int.status === 'NEW' ? (
                              <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border w-fit bg-green-100 text-green-800 border-green-200">
                                NOVO
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200 w-fit">
                                ATENDIDO
                              </span>
                            )}
                        </td>
                        <td className="p-4">
                              <span className="text-xs text-slate-500">Comprador</span>
                        </td>
                        <td className="p-4 font-medium text-navy-900">{int.buyerName}</td>
                        <td className="p-4">
                              {int.type} em {int.region} <br/>
                              <span className="text-xs text-slate-400">Min {int.minBedrooms} quartos</span>
                              <div className="mt-1 font-semibold text-slate-700 text-xs">
                                {int.maxPrice ? int.maxPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''}
                              </div>
                        </td>
                        <td className="p-4">{int.buyerPhone}</td>
                        <td className="p-4">
                            <button
                              type="button"
                              onClick={() => openObservationModal(int, 'INTEREST')}
                              className="flex items-center gap-1 text-navy-900 hover:text-gold-500 transition-colors"
                              title="Marcar como Atendido / Ver Observações"
                            >
                              <CheckCircle className={`h-5 w-5 ${int.status === 'CONTACTED' ? 'fill-green-100 text-green-600' : ''}`} />
                            </button>
                        </td>
                      </tr>
                    ))
                 )}
               </tbody>
             </table>
           </div>
          )}

          {/* TAB: PARTNERS (CORRETOR PARCEIRO) */}
          {activeTab === 'PARTNERS' && (
             <div className="overflow-x-auto">
             <table className="w-full text-left text-sm text-slate-600">
               <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                 <tr>
                   <th className="p-4">Status</th>
                   <th className="p-4">Nome</th>
                   <th className="p-4">CRECI</th>
                   <th className="p-4">Contato (Tel / Email)</th>
                   <th className="p-4">Data</th>
                   <th className="p-4">Ação</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {/* FILTER ONLY PARTNERS */}
                 {data.interests.filter(i => i.isPartnerRequest).length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">Nenhuma solicitação de parceria.</td></tr>
                 ) : (
                    data.interests.filter(i => i.isPartnerRequest).map(int => (
                      <tr key={int.id} className={`hover:bg-slate-50 ${int.status === 'NEW' ? 'bg-blue-50/50' : ''}`}>
                        <td className="p-4">
                            {int.status === 'NEW' ? (
                              <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border w-fit bg-blue-100 text-blue-800 border-blue-200">
                                NOVO
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200 w-fit">
                                APROVADO / CONTATADO
                              </span>
                            )}
                        </td>
                        <td className="p-4 font-medium text-navy-900">{int.buyerName}</td>
                        <td className="p-4 font-mono text-xs font-bold text-slate-600">
                           {int.creci || '-'}
                        </td>
                        <td className="p-4">
                           <div className="flex flex-col gap-1">
                              <span className="flex items-center gap-1 text-xs"><Phone className="h-3 w-3 text-slate-400"/> {int.buyerPhone}</span>
                              <span className="flex items-center gap-1 text-xs"><Mail className="h-3 w-3 text-slate-400"/> {int.email}</span>
                           </div>
                        </td>
                        <td className="p-4 text-slate-400">{new Date(int.createdAt).toLocaleDateString()}</td>
                        <td className="p-4 flex gap-2">
                            {int.status === 'NEW' && (
                              <button 
                                 type="button"
                                 onClick={() => setApprovePartnerModal(int)}
                                 className="flex items-center gap-1 bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded-sm text-xs font-bold transition-colors"
                                 title="Aprovar e Criar Acesso"
                              >
                                 <UserPlus className="h-4 w-4" /> Aprovar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openObservationModal(int, 'INTEREST')}
                              className="flex items-center gap-1 text-navy-900 hover:text-gold-500 transition-colors p-1"
                              title="Ver Observações / Marcar como Atendido"
                            >
                              <CheckCircle className={`h-5 w-5 ${int.status === 'CONTACTED' ? 'fill-green-100 text-green-600' : ''}`} />
                            </button>
                        </td>
                      </tr>
                    ))
                 )}
               </tbody>
             </table>
           </div>
          )}

          {/* TAB: TEAM (ADMIN ONLY) */}
          {activeTab === 'TEAM' && currentUser?.role === 'ADMIN' && (
            <div className="p-6">
              <div className="mb-8 bg-slate-50 p-6 rounded-lg border border-slate-200">
                <h3 className="text-lg font-semibold text-navy-900 mb-4 flex items-center gap-2">
                   <Plus className="h-5 w-5 text-gold-500" /> Cadastrar Novo Gestor
                </h3>
                <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                   <div className="md:col-span-1">
                     <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome</label>
                     <input 
                       type="text" 
                       required 
                       value={newUser.name}
                       onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                       className="w-full p-2 border border-slate-300 rounded-sm bg-white" 
                       placeholder="Nome completo"
                     />
                   </div>
                   <div className="md:col-span-1">
                     <label className="block text-xs font-bold text-slate-500 uppercase mb-1">E-mail</label>
                     <input 
                       type="email" 
                       required 
                       value={newUser.email}
                       onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                       className="w-full p-2 border border-slate-300 rounded-sm bg-white" 
                       placeholder="usuario@email.com"
                     />
                   </div>
                   <div className="md:col-span-1">
                     <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Senha</label>
                     <input 
                       type="text" 
                       required 
                       value={newUser.password}
                       onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                       className="w-full p-2 border border-slate-300 rounded-sm bg-white" 
                       placeholder="Senha de acesso"
                     />
                   </div>
                   <div className="md:col-span-1">
                     <button type="submit" className="w-full py-2 bg-navy-900 text-white font-semibold hover:bg-navy-800 rounded-sm transition-colors">
                       Adicionar Gestor
                     </button>
                   </div>
                </form>
                {teamError && <p className="text-red-600 text-sm mt-2">{teamError}</p>}
                {teamSuccess && <p className="text-green-600 text-sm mt-2">{teamSuccess}</p>}
              </div>

              <h3 className="text-lg font-semibold text-navy-900 mb-4">Gestores Cadastrados</h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-sm text-slate-600">
                   <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                     <tr>
                       <th className="p-4">Nome</th>
                       <th className="p-4">E-mail</th>
                       <th className="p-4">Função</th>
                       <th className="p-4">Ações</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                     {data.users.map(user => (
                       <tr key={user.id} className="hover:bg-slate-50">
                         <td className="p-4 font-medium text-navy-900">{user.name}</td>
                         <td className="p-4">{user.email}</td>
                         <td className="p-4">
                           <span className={`text-xs font-bold px-2 py-1 rounded ${user.role === 'ADMIN' ? 'bg-gold-100 text-gold-800' : 
                                              user.role === 'PARTNER' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'}`}>
                             {user.role}
                           </span>
                         </td>
                         <td className="p-4">
                           {user.role !== 'ADMIN' && (
                             <button 
                               type="button"
                               onClick={() => handleRemoveUser(user.id)}
                               className="text-red-400 hover:text-red-600 transition-colors"
                               title="Remover usuário"
                             >
                               <Trash2 className="h-5 w-5 pointer-events-none" />
                             </button>
                           )}
                         </td>
                       </tr>
                     ))}
                   </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* APPROVE PARTNER MODAL */}
      {approvePartnerModal && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-900/60 backdrop-blur-sm">
             <div className="bg-white rounded-lg shadow-xl w-full max-w-md animate-in fade-in zoom-in duration-200">
                 <div className="bg-green-600 p-4 flex justify-between items-center rounded-t-lg">
                     <h3 className="text-white font-bold text-lg flex items-center gap-2">
                         <UserPlus className="h-5 w-5" />
                         Aprovar Parceiro
                     </h3>
                     <button onClick={() => setApprovePartnerModal(null)} className="text-white/80 hover:text-white"><X className="h-5 w-5"/></button>
                 </div>
                 <div className="p-6">
                     <p className="text-sm text-slate-600 mb-4">
                         Você está aprovando <strong>{approvePartnerModal.buyerName}</strong>.
                     </p>
                     <form onSubmit={handleApprovePartner} className="space-y-4">
                         <div>
                             <label className="block text-xs font-bold text-slate-500 uppercase mb-1">E-mail de Login</label>
                             <input type="text" value={approvePartnerModal.email} disabled className="w-full p-2 bg-slate-100 border border-slate-300 rounded-sm text-slate-500" />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Senha de Acesso (Automática)</label>
                             <div className="relative">
                                 <input 
                                   type="text" 
                                   disabled
                                   value={approvePartnerModal.creci || ''}
                                   className="w-full p-2 pl-9 bg-slate-100 border border-slate-300 rounded-sm text-slate-600 font-mono"
                                 />
                                 <Key className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                             </div>
                             <p className="text-xs text-slate-400 mt-1">A senha será gerada automaticamente com o número do CRECI.</p>
                         </div>
                         <button type="submit" className="w-full py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-sm shadow-md mt-2">
                             Confirmar e Criar Conta
                         </button>
                     </form>
                 </div>
             </div>
         </div>
      )}

      {/* LEAD OBSERVATION MODAL */}
      {isObsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-900/60 backdrop-blur-sm">
           <div className="bg-white rounded-lg shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
              <div className="bg-navy-900 p-4 flex justify-between items-center">
                 <h3 className="text-white font-serif font-bold text-lg flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-400" />
                    Registrar Atendimento
                 </h3>
                 <button onClick={() => setIsObsModalOpen(false)} className="text-slate-300 hover:text-white">
                    <X className="h-5 w-5" />
                 </button>
              </div>
              <div className="p-6">
                 
                 {/* HISTORY SECTION (READ ONLY) */}
                 {existingHistory && (
                   <div className="mb-4">
                      <div className="flex items-center gap-2 mb-2 text-sm font-bold text-slate-600">
                        <History className="h-4 w-4" />
                        Histórico de Atendimento
                      </div>
                      <div className="bg-slate-100 border border-slate-200 p-3 rounded-sm text-sm text-slate-600 h-32 overflow-y-auto whitespace-pre-wrap">
                        {existingHistory}
                      </div>
                   </div>
                 )}

                 <p className="text-sm text-slate-600 mb-2 font-bold">
                    Novo Registro
                 </p>
                 <textarea
                    className="w-full h-32 p-3 border border-slate-300 rounded-sm focus:ring-2 focus:ring-navy-900 resize-none mb-4 bg-white"
                    placeholder="Escreva suas observações..."
                    value={observationText}
                    onChange={(e) => setObservationText(e.target.value)}
                 ></textarea>
                 <div className="flex justify-end gap-3">
                    <button 
                       onClick={() => setIsObsModalOpen(false)}
                       className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-sm transition-colors"
                    >
                       Cancelar
                    </button>
                    <button 
                       onClick={saveObservation}
                       className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-sm shadow-sm flex items-center gap-2"
                    >
                       <Save className="h-4 w-4" />
                       Salvar e Marcar Atendido
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* PROPERTY EDIT MODAL */}
      {editingProperty && (
         <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-navy-900/60 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl my-8 animate-in fade-in zoom-in duration-200">
               <div className="bg-navy-900 p-4 flex justify-between items-center sticky top-0 z-10">
                  <h3 className="text-white font-serif font-bold text-lg flex items-center gap-2">
                     <Edit className="h-5 w-5 text-gold-500" />
                     Editar Imóvel
                  </h3>
                  <button onClick={() => setEditingProperty(null)} className="text-slate-300 hover:text-white">
                     <X className="h-5 w-5" />
                  </button>
               </div>
               
               <form onSubmit={saveEditProperty} className="p-6 max-h-[80vh] overflow-y-auto">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                     {/* Imóvel Info */}
                     <div className="col-span-1 md:col-span-2">
                        <h4 className="text-sm font-bold text-navy-900 uppercase border-b pb-2 mb-4">Dados do Imóvel</h4>
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                        <select 
                           name="type" 
                           value={editingProperty.type} 
                           onChange={handleEditInputChange}
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        >
                           {Object.values(PropertyType).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Região</label>
                        <input 
                           type="text" 
                           name="region"
                           value={editingProperty.region}
                           onChange={handleEditInputChange}
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Condomínio (Nome)</label>
                        <input 
                           type="text" 
                           name="condoName"
                           value={editingProperty.condoName || ''}
                           onChange={handleEditInputChange}
                           placeholder="Nome do Condomínio (Opcional)"
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        />
                     </div>

                     {/* Financials in Edit Mode */}
                     <div className="col-span-1 md:col-span-2 p-3 bg-slate-50 border border-slate-100 rounded">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Valores</label>
                        <div className="grid grid-cols-3 gap-4">
                           <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">Venda</label>
                              <input 
                                 type="text" 
                                 name="price"
                                 value={editFormPrice}
                                 onChange={handleEditInputChange}
                                 className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                              />
                           </div>
                           <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio</label>
                              <input 
                                 type="text" 
                                 name="condoFee"
                                 value={editFormCondo}
                                 onChange={handleEditInputChange}
                                 className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                              />
                           </div>
                           <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">IPTU</label>
                              <input 
                                 type="text" 
                                 name="iptu"
                                 value={editFormIptu}
                                 onChange={handleEditInputChange}
                                 className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                              />
                           </div>
                        </div>
                     </div>

                     <div className="grid grid-cols-2 gap-2">
                        <div>
                           <label className="block text-sm font-medium text-slate-700 mb-1">Quartos</label>
                           <input 
                              type="number" 
                              name="bedrooms"
                              value={editingProperty.bedrooms}
                              onChange={handleEditInputChange}
                              className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                           />
                        </div>
                        <div>
                           <label className="block text-sm font-medium text-slate-700 mb-1">Área (m²)</label>
                           <input 
                              type="number" 
                              name="area"
                              value={editingProperty.area}
                              onChange={handleEditInputChange}
                              className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                           />
                        </div>
                     </div>

                     <div className="col-span-1 md:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                          Link do Vídeo <Youtube className="h-3 w-3 text-red-500" />
                        </label>
                        <input 
                           type="url" 
                           name="videoUrl"
                           value={editingProperty.videoUrl || ''}
                           onChange={handleEditInputChange}
                           placeholder="https://youtube.com/..."
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        />
                     </div>

                     <div className="col-span-1 md:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
                        <textarea 
                           name="description"
                           rows={3}
                           value={editingProperty.description}
                           onChange={handleEditInputChange}
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white resize-none"
                        ></textarea>
                     </div>

                     {/* IMAGE MANAGEMENT SECTION */}
                     <div className="col-span-1 md:col-span-2 mt-4 border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between mb-2">
                           <label className="block text-sm font-medium text-slate-700">
                             Fotos do Imóvel ({editingProperty.images.length}/10)
                           </label>
                           <input 
                              type="file" 
                              ref={editFileInputRef}
                              onChange={handleEditImageUpload}
                              className="hidden" 
                              multiple 
                              accept="image/*"
                           />
                           <button 
                              type="button"
                              onClick={() => editingProperty.images.length < 10 && editFileInputRef.current?.click()}
                              disabled={editingProperty.images.length >= 10 || imageProcessing}
                              className={`text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1 border transition-colors ${
                                editingProperty.images.length >= 10 
                                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' 
                                  : 'bg-white text-navy-900 border-navy-900 hover:bg-navy-900 hover:text-white'
                              }`}
                           >
                              {imageProcessing ? 'Processando...' : <><Plus className="h-3 w-3"/> Adicionar Foto</>}
                           </button>
                        </div>
                        
                        {editingProperty.images.length === 0 ? (
                           <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded p-4 text-center text-sm text-slate-400">
                              Sem fotos cadastradas.
                           </div>
                        ) : (
                           <div className="grid grid-cols-5 gap-2">
                              {editingProperty.images.map((img, index) => (
                                 <div 
                                    key={index} 
                                    draggable
                                    onDragStart={(e) => handleEditDragStart(e, index)}
                                    onDragOver={(e) => handleEditDragOver(e, index)}
                                    onDrop={(e) => handleEditDrop(e, index)}
                                    onDragEnd={handleEditDragEnd}
                                    className={`relative group aspect-square rounded border overflow-hidden cursor-move transition-all ${
                                       draggedEditItem === index 
                                         ? 'opacity-50 border-gold-500 scale-95' 
                                         : 'border-slate-200 bg-slate-100'
                                    }`}
                                 >
                                    <img src={img} alt={`Foto ${index}`} className="w-full h-full object-cover pointer-events-none" />
                                    
                                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white opacity-0 group-hover:opacity-60 pointer-events-none transition-opacity">
                                       <GripHorizontal className="h-6 w-6 drop-shadow-md" />
                                    </div>

                                    <button 
                                       type="button"
                                       onClick={() => removeEditImage(index)}
                                       className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 shadow hover:bg-red-600 transition-colors opacity-0 group-hover:opacity-100 z-10"
                                       title="Remover"
                                    >
                                       <X className="h-3 w-3" />
                                    </button>

                                    <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full backdrop-blur-sm pointer-events-none">
                                       #{index + 1}
                                    </div>
                                 </div>
                              ))}
                           </div>
                        )}
                     </div>

                     {/* Owner Info */}
                     <div className="col-span-1 md:col-span-2 mt-4">
                        <h4 className="text-sm font-bold text-navy-900 uppercase border-b pb-2 mb-4">Dados do Proprietário</h4>
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Nome</label>
                        <input 
                           type="text" 
                           name="ownerName"
                           value={editingProperty.ownerName}
                           onChange={handleEditInputChange}
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                        <input 
                           type="tel" 
                           name="ownerPhone"
                           value={editingProperty.ownerPhone}
                           onChange={handleEditInputChange}
                           maxLength={15}
                           className="w-full p-2 border border-slate-300 rounded-sm bg-white"
                        />
                     </div>
                  </div>

                  <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-slate-100">
                     <button 
                        type="button"
                        onClick={() => setEditingProperty(null)}
                        className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-sm transition-colors"
                     >
                        Cancelar
                     </button>
                     <button 
                        type="submit"
                        disabled={imageProcessing}
                        className="px-6 py-2 bg-navy-900 hover:bg-navy-800 text-white font-bold rounded-sm shadow-sm flex items-center gap-2 disabled:opacity-50"
                     >
                        <Save className="h-4 w-4" />
                        Salvar Alterações
                     </button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* PROPERTY DELETION CONFIRMATION MODAL */}
      {propertyToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-navy-900/80 backdrop-blur-sm">
           <div className="bg-white rounded-lg shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200 border-t-4 border-red-500">
              <div className="p-6">
                 <div className="flex flex-col items-center text-center mb-6">
                    <div className="bg-red-100 p-3 rounded-full mb-4">
                       <AlertTriangle className="h-8 w-8 text-red-600" />
                    </div>
                    
                    {propertyToDelete.status === 'INACTIVE' ? (
                        <>
                           <h3 className="text-xl font-bold text-navy-900">Exclusão Permanente</h3>
                           <p className="text-slate-500 mt-2 text-sm">
                              Tem certeza que deseja apagar <strong>definitivamente</strong> o imóvel <strong>{propertyToDelete.condoName}</strong>?
                           </p>
                           <p className="text-red-600 text-xs font-bold mt-2 bg-red-50 px-2 py-1 rounded">
                              Esta ação não pode ser desfeita. O imóvel será apagado do sistema.
                           </p>
                        </>
                    ) : (
                        <>
                           <h3 className="text-xl font-bold text-navy-900">Mover para Inativos</h3>
                           <p className="text-slate-500 mt-2 text-sm">
                              Deseja desativar o imóvel <strong>{propertyToDelete.condoName}</strong>?
                           </p>
                           <p className="text-amber-600 text-xs font-bold mt-2 bg-amber-50 px-2 py-1 rounded">
                              Ele sairá do site, mas poderá ser reativado na aba "Imóveis Inativos".
                           </p>
                        </>
                    )}
                 </div>
                 
                 <div className="flex gap-3">
                    <button 
                       onClick={() => setPropertyToDelete(null)}
                       className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-sm transition-colors"
                    >
                       Cancelar
                    </button>
                    <button 
                       onClick={confirmDeleteProperty}
                       className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-sm shadow-md transition-colors flex items-center justify-center gap-2"
                    >
                       <Trash2 className="h-4 w-4" />
                       {propertyToDelete.status === 'INACTIVE' ? 'Apagar Para Sempre' : 'Desativar Imóvel'}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Backoffice;
