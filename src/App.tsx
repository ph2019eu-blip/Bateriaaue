/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import html2canvas from 'html2canvas';
import { 
  Users, 
  UserPlus, 
  CreditCard, 
  Music, 
  Calendar, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle,
  Menu,
  X,
  Plus,
  History,
  Trash2,
  Instagram,
  MessageCircle,
  RefreshCw,
  Search,
  Cake,
  Download,
  Share2,
  Camera,
  LogIn,
  LogOut
} from 'lucide-react';
import { ConfirmationDialog } from './components/ConfirmationDialog';

type Member = {
  id: number;
  name: string;
  email: string;
  phone: string;
  instrument: string;
  status: string;
  created_at: string;
  birth_date: string;
  nickname: string;
  registration_number: string;
};

type Payment = {
  id: number;
  member_id: number;
  month: number;
  year: number;
  amount: number;
  method: string;
  payment_date: string;
};

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const PAYMENT_METHODS = ["Pix", "Dinheiro", "Cartão", "Transferência"];

const INSTRUMENTS = [
  "Surdo 1", "Surdo 2", "Surdo 3", "Caixa", "Repique", "Tamborim", "Chocalho",
  "Diretoria", "Mestre", "Diretor de Ala", "Guitarra", "Cavaquinho"
];

export default function App() {
  const [view, setView] = useState<'home' | 'register' | 'admin'>('home');
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);
  const [showDeletePaymentConfirm, setShowDeletePaymentConfirm] = useState(false);
  const [paymentToDeleteId, setPaymentToDeleteId] = useState<number | null>(null);
  const [showEditMemberConfirm, setShowEditMemberConfirm] = useState(false);
  const [showDeleteMemberConfirm, setShowDeleteMemberConfirm] = useState(false);
  const [adminView, setAdminView] = useState<'default' | 'wings'>('default');
  const [memberDetailTab, setMemberDetailTab] = useState<'payments' | 'ficha'>('payments');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminAccessGranted, setAdminAccessGranted] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'member' | null>(null);
  const [memberLoginId, setMemberLoginId] = useState('AUE-2026-');
  const [searchTerm, setSearchTerm] = useState('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isGeneratingReceipt, setIsGeneratingReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState<Payment | null>(null);

  const receiptRef = useRef<HTMLDivElement>(null);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    // If it's a full ISO string or has time, use toLocaleDateString
    if (dateStr.includes('T') || dateStr.includes(' ')) {
      return new Date(dateStr).toLocaleDateString();
    }
    // If it's just YYYY-MM-DD, format manually to avoid timezone shift
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // Registration Form State
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    instrument: INSTRUMENTS[0],
    birth_date: '',
    nickname: ''
  });

  // Admin State
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [memberPayments, setMemberPayments] = useState<Payment[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingPayment, setEditingPayment] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    instrument: '',
    birth_date: '',
    nickname: '',
    registration_number: ''
  });
  const [paymentForm, setPaymentForm] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    amount: 40,
    method: 'Pix',
    payment_date: new Date().toISOString().split('T')[0]
  });
  const [editPaymentForm, setEditPaymentForm] = useState({
    amount: 0,
    method: ''
  });

  useEffect(() => {
    if (view === 'admin' || view === 'home') {
      fetchMembers();
    }
  }, [view]);

  const fetchMembers = async () => {
    try {
      console.log("Fetching members...");
      const res = await fetch('/api/members');
      const data = await res.json();
      console.log("Members fetched:", data);
      setMembers(data);
      return data;
    } catch (err) {
      console.error("Failed to fetch members", err);
      throw err;
    }
  };

  const handleMemberLogin = () => {
    if (!memberLoginId.trim()) {
      setNotification({ type: 'error', message: 'Por favor, insira seu número de inscrição.' });
      return;
    }
    
    const member = members.find(m => m.registration_number?.toUpperCase() === memberLoginId.toUpperCase());
    if (member) {
      setSelectedMember(member);
      setUserRole('member');
      setView('admin');
      fetchPayments(member.id);
      setNotification({ type: 'success', message: `Bem-vindo, ${member.name}!` });
    } else {
      setNotification({ type: 'error', message: 'Número de inscrição não encontrado.' });
    }
  };

  const handleSync = async () => {
    setLoading(true);
    try {
      await fetchMembers();
      setNotification({ type: 'success', message: 'Banco de dados sincronizado com sucesso!' });
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro ao sincronizar banco de dados.' });
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(members, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `aue_members_backup_${new Date().toISOString().split('T')[0]}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        if (!content) throw new Error("Arquivo vazio");
        
        const importedMembers = JSON.parse(content);
        if (!Array.isArray(importedMembers)) throw new Error("Formato inválido: o arquivo deve conter uma lista de membros.");

        setLoading(true);
        let successCount = 0;
        let skipCount = 0;
        let errorCount = 0;

        for (const member of importedMembers) {
          // Basic validation
          if (!member.name || !member.email) {
            errorCount++;
            continue;
          }

          // Skip if already in local state to avoid unnecessary requests
          if (members.some(m => m.email.toLowerCase() === member.email.toLowerCase())) {
            skipCount++;
            continue;
          }

          try {
            const res = await fetch('/api/members', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: member.name,
                email: member.email,
                phone: member.phone || '',
                instrument: member.instrument || INSTRUMENTS[0],
                birth_date: member.birth_date || '',
                nickname: member.nickname || '',
                registration_number: member.registration_number || null
              })
            });
            
            if (res.ok) {
              successCount++;
            } else {
              const errorData = await res.json();
              if (errorData.error?.includes("já está cadastrado")) {
                skipCount++;
              } else {
                errorCount++;
              }
            }
          } catch (err) {
            console.error("Failed to import member", member.name, err);
            errorCount++;
          }
        }
        
        let finalMessage = `${successCount} membros importados com sucesso.`;
        if (skipCount > 0) finalMessage += ` ${skipCount} já existiam.`;
        if (errorCount > 0) finalMessage += ` ${errorCount} erros.`;

        setNotification({ 
          type: successCount > 0 ? 'success' : 'error', 
          message: finalMessage
        });
        await fetchMembers();
      } catch (err: any) {
        setNotification({ type: 'error', message: `Erro ao importar: ${err.message}` });
      } finally {
        setLoading(false);
        if (e.target) e.target.value = ''; // Reset input
        setTimeout(() => setNotification(null), 6000);
      }
    };
    reader.readAsText(file);
  };

  const fetchPayments = async (memberId: number) => {
    try {
      const res = await fetch(`/api/members/${memberId}/payments`);
      const data = await res.json();
      setMemberPayments(data);
    } catch (err) {
      console.error("Failed to fetch payments", err);
    }
  };

  const birthdayMembers = useMemo(() => {
    const today = new Date();
    const todayMonthDay = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    return members.filter(member => {
      if (!member.birth_date) return false;
      // birth_date is YYYY-MM-DD
      return member.birth_date.endsWith(todayMonthDay);
    });
  }, [members]);

  const recentMembers = useMemo(() => {
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    return members.filter(m => {
      if (!m.created_at) return false;
      const date = new Date(m.created_at.replace(' ', 'T'));
      return !isNaN(date.getTime()) && date >= fortyEightHoursAgo;
    });
  }, [members]);

  const isNewMember = (createdAt: string) => {
    if (!createdAt) return false;
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const date = new Date(createdAt.replace(' ', 'T'));
    return !isNaN(date.getTime()) && date >= fortyEightHoursAgo;
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/members/${selectedMember.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (res.ok) {
        setNotification({ type: 'success', message: 'Cadastro atualizado com sucesso!' });
        setIsEditing(false);
        fetchMembers();
        setSelectedMember({ ...selectedMember, ...editForm });
      } else {
        const data = await res.json();
        setNotification({ type: 'error', message: data.error || 'Erro ao atualizar cadastro.' });
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro de conexão.' });
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm)
      });
      if (res.ok) {
        const data = await res.json();
        setNotification({ 
          type: 'success', 
          message: data.message || `Inscrição realizada! Seu número é: ${data.registration_number}. Bem-vindo à Auê!` 
        });
        setRegForm({ name: '', email: '', phone: '', instrument: INSTRUMENTS[0], birth_date: '', nickname: '' });
        setTimeout(() => setView('home'), 4000);
      } else {
        const data = await res.json();
        setNotification({ type: 'error', message: data.error || 'Erro ao realizar inscrição.' });
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro de conexão.' });
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    setLoading(true);
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...paymentForm, member_id: selectedMember.id })
      });
      if (res.ok) {
        setNotification({ type: 'success', message: 'Pagamento registrado!' });
        fetchPayments(selectedMember.id);
      } else {
        setNotification({ type: 'error', message: 'Erro ao registrar pagamento.' });
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro de conexão.' });
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPayment === null || !selectedMember) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/payments/${editingPayment}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editPaymentForm)
      });
      if (res.ok) {
        setNotification({ type: 'success', message: 'Pagamento atualizado!' });
        setEditingPayment(null);
        fetchPayments(selectedMember.id);
      } else {
        setNotification({ type: 'error', message: 'Erro ao atualizar pagamento.' });
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro de conexão.' });
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleDeletePayment = (paymentId: number) => {
    if (!selectedMember) return;
    setPaymentToDeleteId(paymentId);
    setShowDeletePaymentConfirm(true);
  };

  const confirmDeletePayment = async (password: string) => {
    if (password !== '2019') {
      // This will be handled by the ConfirmationDialog's internal state
      // setPasswordError(true) is not directly accessible here
      // We will rely on the dialog to show the error
      return;
    }
    setShowDeletePaymentConfirm(false);
    if (!selectedMember || paymentToDeleteId === null) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/payments/${paymentToDeleteId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        console.log('Payment deleted successfully');
        setNotification({ type: 'success', message: 'Pagamento excluído!' });
        fetchPayments(selectedMember.id);
      } else {
        const errorData = await res.json();
        console.error('Failed to delete payment:', errorData);
        setNotification({ type: 'error', message: `Erro ao excluir: ${errorData.error || 'Erro desconhecido'}` });
      }
    } catch (err) {
      console.error('Connection error during payment deletion:', err);
      setNotification({ type: 'error', message: 'Erro de conexão.' });
    } finally {
      setLoading(false);
      setPaymentToDeleteId(null);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const cancelDeletePayment = () => {
    setShowDeletePaymentConfirm(false);
    setPaymentToDeleteId(null);
  };

  const handleEditMember = () => {
    if (!selectedMember) return;
    setShowEditMemberConfirm(true);
  };

  const confirmEditMember = (password: string) => {
    if (password !== '2019') {
      return false;
    }
    setShowEditMemberConfirm(false);
    setIsEditing(true);
    setEditForm({
      name: selectedMember.name,
      email: selectedMember.email,
      phone: selectedMember.phone,
      instrument: selectedMember.instrument,
      birth_date: selectedMember.birth_date || '',
      nickname: selectedMember.nickname || '',
      registration_number: selectedMember.registration_number || ''
    });
    return true;
  };

  const cancelEditMember = () => {
    setShowEditMemberConfirm(false);
  };

  const sendWhatsAppFicha = (member: Member) => {
    const message = `*FICHA DE INSCRIÇÃO - BATERIA AUÊ* 🥁
----------------------------------
*Nº Inscrição:* ${member.registration_number || 'S/N'}
*Nome:* ${member.name}
*Apelido:* ${member.nickname || '-'}
*Instrumento:* ${member.instrument}
*Data de Nascimento:* ${formatDate(member.birth_date)}
*Telefone:* +55 ${member.phone}
*E-mail:* ${member.email}
*Data de Cadastro:* ${new Date(member.created_at).toLocaleDateString()}
----------------------------------
_Gerado via Sistema de Gestão Auê_`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
  };



  const downloadImage = (dataUrl: string, member: Member, type: 'FICHA' | 'RECIBO' = 'FICHA') => {
    const link = document.createElement('a');
    link.download = `${type}-AUE-${member.registration_number}.png`;
    link.href = dataUrl;
    link.click();
    setNotification({ 
      type: 'success', 
      message: 'Foto gerada! Baixe e envie pelo WhatsApp.' 
    });
  };

  const sendWhatsAppReceipt = (member: Member, payment: Payment) => {
    const message = `*RECIBO DE PAGAMENTO - BATERIA AUÊ* 🥁
----------------------------------
*Nº Inscrição:* ${member.registration_number || 'S/N'}
*Nome:* ${member.name}
*Referência:* ${MONTHS[payment.month - 1]} / ${payment.year}
*Valor:* R$ ${payment.amount.toFixed(2)}
*Método:* ${payment.method}
*Data do Pagamento:* ${formatDate(payment.payment_date)}
----------------------------------
_Recebemos com sucesso a sua mensalidade. Obrigado por fortalecer nossa bateria!_
_Gerado via Sistema de Gestão Auê_`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
  };

  const generateReceiptImage = async (member: Member, payment: Payment) => {
    setReceiptData(payment);
    setIsGeneratingReceipt(true);
    
    try {
      // Wait for state update and render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      if (!receiptRef.current) {
        throw new Error('Elemento do recibo não encontrado após renderização.');
      }
      
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: '#FFFFFF',
        logging: false,
        useCORS: true,
        allowTaint: true,
        onclone: (clonedDoc) => {
          const element = clonedDoc.getElementById('receipt-render-container');
          if (element) {
            element.style.position = 'static';
            element.style.left = '0';
            element.style.visibility = 'visible';
          }
        }
      });
      
      const image = canvas.toDataURL('image/png', 1.0);
      
      const dataURLToBlob = (dataURL: string) => {
        const arr = dataURL.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
      };

      const blob = dataURLToBlob(image);
      const file = new File([blob], `RECIBO-AUE-${payment.id}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `Recibo de Pagamento - ${member.name}`,
            text: `Recibo de Pagamento Auê - ${MONTHS[payment.month - 1]}/${payment.year}`
          });
          setNotification({ type: 'success', message: 'Recibo compartilhado!' });
        } catch (shareErr: any) {
          if (shareErr.name !== 'AbortError') {
            downloadImage(image, member, 'RECIBO');
          }
        }
      } else {
        downloadImage(image, member, 'RECIBO');
      }
    } catch (err: any) {
      console.error('Error generating receipt:', err);
      setNotification({ type: 'error', message: `Erro ao gerar recibo: ${err.message || 'Erro desconhecido'}` });
    } finally {
      setIsGeneratingReceipt(false);
    }
  };

  const handleDeleteMember = async (password: string) => {
    if (password !== '2019' || !selectedMember) return false;
    
    setLoading(true);
    try {
      const res = await fetch(`/api/members/${selectedMember.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setNotification({ type: 'success', message: 'Membro excluído com sucesso!' });
        setSelectedMember(null);
        fetchMembers();
        setShowDeleteMemberConfirm(false);
        return true;
      } else {
        setNotification({ type: 'error', message: 'Erro ao excluir membro.' });
        return false;
      }
    } catch (err) {
      setNotification({ type: 'error', message: 'Erro de conexão.' });
      return false;
    } finally {
      setLoading(false);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleAdminAccess = (password: string) => {
    if (password === '2019') {
      setAdminAccessGranted(true);
      setShowAdminPassword(false);
      setView('admin');
      return true;
    } else {
      return false;
    }
  };

  const WingsView = ({ members }: { members: Member[] }) => {
    const groupedMembers = useMemo(() => {
        const wings: { [key: string]: Member[] } = {
            "Diretoria": [],
            "Mestre": [],
            "Diretor de Ala": [],
            "Harmonia": [],
            "Surdo 1": [],
            "Surdo 2": [],
            "Surdo 3": [],
            "Caixas": [],
            "Repiques": [],
            "Tamborins": [],
            "Chocalhos": [],
            "Outros": [],
        };

        members.forEach(member => {
            const instrument = member.instrument;
            if (instrument === 'Diretoria') wings['Diretoria'].push(member);
            else if (instrument === 'Mestre') wings['Mestre'].push(member);
            else if (instrument === 'Diretor de Ala') wings['Diretor de Ala'].push(member);
            else if (['Guitarra', 'Cavaquinho'].includes(instrument)) wings['Harmonia'].push(member);
            else if (instrument === 'Surdo 1') wings['Surdo 1'].push(member);
            else if (instrument === 'Surdo 2') wings['Surdo 2'].push(member);
            else if (instrument === 'Surdo 3') wings['Surdo 3'].push(member);
            else if (instrument.toLowerCase().includes('caixa')) wings['Caixas'].push(member);
            else if (instrument.toLowerCase().includes('repique')) wings['Repiques'].push(member);
            else if (instrument.toLowerCase().includes('tamborim')) wings['Tamborins'].push(member);
            else if (instrument.toLowerCase().includes('chocalho')) wings['Chocalhos'].push(member);
            else wings['Outros'].push(member);
        });

        return wings;
    }, [members]);

    const wingOrder = ["Diretoria", "Mestre", "Diretor de Ala", "Harmonia", "Surdo 1", "Surdo 2", "Surdo 3", "Caixas", "Repiques", "Tamborins", "Chocalhos", "Outros"];

    return (
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
        >
            {wingOrder.map(wingName => (
              (groupedMembers[wingName].length > 0) && (
                <div key={wingName} className="bg-white rounded-2xl border border-black/10 p-6 shadow-sm">
                    <h3 className="text-lg font-bold uppercase tracking-tighter mb-4 flex justify-between items-center">
                        <span>{wingName}</span>
                        <span className="text-sm font-mono bg-gray-100 px-2 py-0.5 rounded-md">{groupedMembers[wingName].length}</span>
                    </h3>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                        {groupedMembers[wingName].map(member => (
                            <div key={member.id} className="flex justify-between items-center text-sm p-2 rounded-lg bg-gray-50 hover:bg-gray-100">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{member.name} {member.nickname ? `(${member.nickname})` : ''}</span>
                                    <span className="text-[8px] font-mono bg-black/5 px-1 rounded text-black/40">
                                      {member.registration_number || 'S/N'}
                                    </span>
                                  </div>
                                  <a 
                                    href={`https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-xs text-green-600 hover:text-green-700 font-mono font-bold"
                                  >
                                    +55 {member.phone}
                                  </a>
                                </div>
                                <span className="text-xs text-black/50 font-mono">{member.instrument}</span>
                            </div>
                        ))}
                    </div>
                </div>
              )
            ))}
        </motion.div>
    );
};

return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans selection:bg-neon-orange selection:text-white">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-black/5 px-6 py-4 flex justify-between items-center">
        <div 
          className="flex items-center gap-2 cursor-pointer" 
          onClick={() => setView('home')}
        >
          <div className="w-10 h-10 bg-neon-orange rounded-full flex items-center justify-center font-bold text-xl border-2 border-black shadow-[0_0_15px_var(--color-neon-orange-glow)]">
            A
          </div>
          <span className="font-bold text-xl tracking-tighter uppercase">Bateria Auê</span>
        </div>
        <div className="flex gap-6 items-center">
          <button 
            onClick={() => setView('register')}
            className={`text-sm font-semibold uppercase tracking-widest hover:text-neon-orange transition-colors ${view === 'register' ? 'text-neon-orange underline underline-offset-8' : ''}`}
          >
            Inscrição
          </button>
          <button 
            onClick={() => {
              if (adminAccessGranted || userRole === 'member') {
                setView('admin');
              } else {
                setShowAdminPassword(true);
              }
            }}
            className={`text-sm font-semibold uppercase tracking-widest hover:text-neon-orange transition-colors ${view === 'admin' ? 'text-neon-orange underline underline-offset-8' : ''}`}
          >
            Gestão
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pb-12 px-6 max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-12 pt-20"
            >
              <section className="relative h-[calc(100vh-160px)] rounded-3xl overflow-hidden flex items-center justify-center p-6 md:p-12 shiny-black">
                {/* Glitter Overlay */}
                <div className="absolute inset-0 glitter-bg" />
                
                <img 
                  src="https://picsum.photos/seed/drums/1920/1080" 
                  className="absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-overlay"
                  alt="Bateria"
                  referrerPolicy="no-referrer"
                />
                {/* Gradient Overlay for visibility */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/60" />
                
                <div className="relative z-10 text-center">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8 }}
                  >
                    <h1 className="text-5xl md:text-[10rem] font-black text-white leading-none tracking-tighter uppercase mb-8 drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)]">
                      Bateria <span className="text-neon-orange drop-shadow-[0_0_30px_rgba(255,95,31,1)]">Auê</span>
                    </h1>
                    <p className="text-white text-lg md:text-2xl max-w-xl mx-auto mb-10 font-bold drop-shadow-[0_2px_10px_rgba(0,0,0,1)]">
                      O MELHOR CARNAVAL DA SUA VIDA, COMEÇA AQUI!
                    </p>
                  </motion.div>
                </div>
              </section>

              {/* Stats Summary */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-6 rounded-[2rem] border border-black/5 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-40 mb-1">Aniversariantes</p>
                  <p className="text-3xl font-bold tracking-tighter text-neon-orange">{birthdayMembers.length}</p>
                </div>
                <div className="bg-white p-6 rounded-[2rem] border border-black/5 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-40 mb-1">Status do Banco</p>
                  <p className="text-3xl font-bold tracking-tighter text-blue-600">Online</p>
                </div>
              </div>

              {birthdayMembers.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white border-2 border-neon-orange/30 p-8 rounded-[2rem] shadow-xl relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Cake size={120} className="text-neon-orange" />
                  </div>
                  <div className="relative z-10">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 bg-neon-orange text-white rounded-2xl flex items-center justify-center shadow-lg shadow-neon-orange/20">
                        <Cake size={24} />
                      </div>
                      <div>
                        <h2 className="text-2xl font-bold uppercase tracking-tighter">Aniversariantes de Hoje! 🎂</h2>
                        <p className="text-sm text-black/40 font-bold uppercase tracking-widest">Nossa bateria em festa</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {birthdayMembers.map(member => (
                        <div key={member.id} className="bg-[#F5F5F0] p-5 rounded-2xl border border-black/5 flex justify-between items-center group hover:border-neon-orange/30 transition-all">
                          <div>
                            <p className="font-bold text-lg leading-tight">{member.name}</p>
                            {member.nickname && <p className="text-sm text-neon-orange font-medium">"{member.nickname}"</p>}
                            <a 
                              href={`https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-green-600 hover:text-green-700 flex items-center gap-1 mt-2 font-bold"
                            >
                              <MessageCircle size={12} />
                              +55 {member.phone}
                            </a>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-bold uppercase px-3 py-1 bg-black text-white rounded-full">
                              {member.instrument}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white p-8 rounded-3xl border border-black/5 shadow-sm">
                  <Music className="text-neon-orange mb-4" size={32} />
                  <h3 className="text-xl font-bold mb-2 uppercase">Ensaios Semanais</h3>
                  <p className="text-black/60">Todos os Domingos das 15h às 20h.</p>
                </div>
                <div className="bg-white p-8 rounded-3xl border border-black/5 shadow-sm">
                  <Users className="text-green-500 mb-4" size={32} />
                  <h3 className="text-xl font-bold mb-2 uppercase">Comunidade</h3>
                  <p className="text-black/60">Mais que uma bateria, uma família unida pelo samba e pela amizade.</p>
                </div>
              </div>

              {/* Member Login Section */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-black p-12 rounded-[3rem] shadow-2xl relative overflow-hidden text-center"
              >
                <div className="absolute inset-0 glitter-bg opacity-20" />
                <div className="relative z-10 max-w-2xl mx-auto space-y-8">
                  <div>
                    <h2 className="text-3xl md:text-5xl font-black text-white uppercase tracking-tighter mb-4">
                      Área do <span className="text-neon-orange">Ritmista</span>
                    </h2>
                    <p className="text-white/60 font-medium uppercase tracking-widest text-sm">
                      Consulte seus dados, histórico de mensalidades e ficha de inscrição
                    </p>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-4 bg-white/10 p-2 rounded-2xl backdrop-blur-md border border-white/10">
                    <input 
                      type="text" 
                      placeholder="Nº DE INSCRIÇÃO (EX: AUE-2026-0001)"
                      value={memberLoginId}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        if (val.length < 9) {
                          setMemberLoginId('AUE-2026-');
                        } else {
                          setMemberLoginId(val);
                        }
                      }}
                      className="flex-1 bg-transparent border-none px-6 py-4 text-white font-mono text-lg focus:ring-0 outline-none placeholder:text-white/20"
                    />
                    <button 
                      onClick={handleMemberLogin}
                      className="bg-neon-orange text-white px-10 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-white hover:text-black transition-all shadow-xl shadow-neon-orange/20 flex items-center justify-center gap-3"
                    >
                      <LogIn size={20} />
                      Acessar
                    </button>
                  </div>
                  
                  <p className="text-[10px] text-white/30 font-bold uppercase tracking-[0.3em]">
                    Não sabe seu número? Entre em contato com a diretoria.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}

          {view === 'register' && (
            <motion.div 
              key="register"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-2xl mx-auto pt-24"
            >
              <div className="bg-white p-12 rounded-[2rem] border border-black/10 shadow-2xl">
                <h2 className="text-4xl font-bold uppercase tracking-tighter mb-8">Ficha de Inscrição</h2>
                <form onSubmit={handleRegister} className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">Nome Completo</label>
                    <input 
                      required
                      type="text" 
                      value={regForm.name}
                      onChange={e => setRegForm({...regForm, name: e.target.value})}
                      className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all"
                      placeholder="Ex: João Silva"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">Apelido (Como quer ser chamado)</label>
                    <input 
                      type="text" 
                      value={regForm.nickname}
                      onChange={e => setRegForm({...regForm, nickname: e.target.value})}
                      className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all"
                      placeholder="Ex: Jão"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">E-mail</label>
                      <input 
                        required
                        type="email" 
                        value={regForm.email}
                        onChange={e => setRegForm({...regForm, email: e.target.value})}
                        className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all"
                        placeholder="joao@email.com"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">Telefone (WhatsApp)</label>
                      <input 
                        required
                        type="tel" 
                        value={regForm.phone}
                        onChange={e => setRegForm({...regForm, phone: e.target.value})}
                        className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all"
                        placeholder="(00) 00000-0000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">Data de Nascimento</label>
                      <input 
                        required
                        type="date" 
                        value={regForm.birth_date}
                        onChange={e => setRegForm({...regForm, birth_date: e.target.value})}
                        className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-black/40 mb-2">Instrumento de Interesse</label>
                    <select 
                      value={regForm.instrument}
                      onChange={e => setRegForm({...regForm, instrument: e.target.value})}
                      className="w-full px-4 py-3 bg-[#F5F5F0] rounded-xl border-none focus:ring-2 focus:ring-neon-orange outline-none transition-all appearance-none"
                    >
                      {INSTRUMENTS.map(inst => (
                        <option key={inst} value={inst}>{inst}</option>
                      ))}
                    </select>
                  </div>
                  <button 
                    disabled={loading}
                    type="submit"
                    className="w-full bg-black text-white py-4 rounded-xl font-bold uppercase tracking-widest hover:bg-neon-orange hover:text-white transition-all disabled:opacity-50 shadow-lg hover:shadow-neon-orange/20"
                  >
                    {loading ? 'Enviando...' : 'Confirmar Inscrição'}
                  </button>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'admin' && (
            <motion.div 
              key="admin"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8 pt-24"
            >
              {userRole === 'member' ? (
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-4xl font-bold uppercase tracking-tighter">Minha Área</h2>
                    <p className="text-black/50">Visualize seus dados e mensalidades</p>
                  </div>
                  <button 
                    onClick={() => {
                      setUserRole(null);
                      setSelectedMember(null);
                      setMemberLoginId('AUE-2026-');
                      setView('home');
                    }}
                    className="px-6 py-2 bg-black text-white rounded-full text-xs font-bold uppercase tracking-widest hover:bg-neon-orange transition-colors flex items-center gap-2"
                  >
                    <LogOut size={14} />
                    Sair
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-4xl font-bold uppercase tracking-tighter">Gestão de Bateria</h2>
                    <p className="text-black/50">Controle de membros e mensalidades</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={handleSync}
                      className="flex items-center gap-2 px-4 py-2 bg-white rounded-full border border-black/10 hover:bg-gray-100 transition-colors text-xs font-bold uppercase tracking-widest"
                      title="Sincronizar Banco de Dados"
                    >
                      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                      {loading ? 'Sincronizando...' : 'Sincronizar'}
                    </button>
                    <button 
                      onClick={handleExport}
                      className="px-4 py-2 bg-black text-white rounded-full text-xs font-bold uppercase tracking-widest hover:bg-neon-orange transition-colors"
                      title="Exportar Backup"
                    >
                      Exportar
                    </button>
                    <label className="px-4 py-2 bg-white border border-black/10 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-gray-100 transition-colors cursor-pointer">
                      Recuperar
                      <input 
                        type="file" 
                        accept=".json" 
                        onChange={handleImport} 
                        className="hidden" 
                      />
                    </label>
                    <div className="bg-white p-1 rounded-full border border-black/10 text-sm font-bold flex">
                      <button 
                        onClick={() => setAdminView('default')}
                        className={`px-3 py-1 rounded-full text-xs uppercase transition-colors ${adminView === 'default' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}>
                        Lista
                      </button>
                      <button 
                        onClick={() => setAdminView('wings')}
                        className={`px-3 py-1 rounded-full text-xs uppercase transition-colors ${adminView === 'wings' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}>
                        Alas
                      </button>
                    </div>
                    <div className="bg-white px-4 py-2 rounded-full border border-black/10 text-sm font-bold">
                      {members.length} Integrantes
                    </div>
                  </div>
                </div>
              )}

              {userRole !== 'member' && birthdayMembers.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-gradient-to-r from-neon-orange/10 to-orange-500/10 border border-neon-orange/20 p-6 rounded-[2rem] shadow-sm"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-neon-orange text-white rounded-xl">
                      <Cake size={20} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold uppercase tracking-tighter">Aniversariantes do Dia! 🎂</h3>
                      <p className="text-xs text-black/40 font-bold uppercase tracking-widest">Parabenize nossos ritmistas</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {birthdayMembers.map(member => (
                      <div key={member.id} className="bg-white/50 backdrop-blur-sm p-4 rounded-2xl border border-white/20 flex justify-between items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm">{member.name} {member.nickname ? `(${member.nickname})` : ''}</p>
                            <span className="text-[8px] font-mono bg-black/5 px-1 rounded text-black/40">
                              {member.registration_number || 'S/N'}
                            </span>
                          </div>
                          <a 
                            href={`https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-green-600 hover:text-green-700 flex items-center gap-1 mt-1 font-bold"
                          >
                            <MessageCircle size={10} />
                            +55 {member.phone}
                          </a>
                        </div>
                        <span className="text-[10px] font-bold uppercase px-2 py-1 bg-neon-orange/10 text-neon-orange rounded-full">
                          {member.instrument}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}



              <AnimatePresence mode="wait">
              {adminView === 'default' ? (
                <motion.div 
                  key="default-view"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className={userRole === 'member' ? "w-full" : "grid grid-cols-1 lg:grid-cols-3 gap-8"}
                >
                  {/* Members List */}
                  {userRole !== 'member' && (
                    <div className="lg:col-span-2 space-y-4">
                      <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-black/20" size={18} />
                        <input 
                          type="text"
                          placeholder="Pesquisar por nome ou apelido..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-12 pr-4 py-4 bg-white rounded-2xl border border-black/10 focus:ring-2 focus:ring-neon-orange outline-none transition-all shadow-sm"
                        />
                      </div>
                      <div className="bg-white rounded-[2rem] border border-black/10 overflow-hidden">
                        <div className="p-6 border-b border-black/5 bg-[#F5F5F0]/50 flex justify-between items-center">
                          <span className="text-xs font-bold uppercase tracking-widest opacity-40">Membro</span>
                          <span className="text-xs font-bold uppercase tracking-widest opacity-40">Instrumento</span>
                        </div>
                        <div className="divide-y divide-black/5 max-h-[600px] overflow-y-auto">
                          {members
                            .filter(member => 
                              member.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              (member.nickname && member.nickname.toLowerCase().includes(searchTerm.toLowerCase())) ||
                              (member.registration_number && member.registration_number.toLowerCase().includes(searchTerm.toLowerCase()))
                            )
                            .map(member => (
                            <div 
                              key={member.id}
                              onClick={() => {
                                setSelectedMember(member);
                                fetchPayments(member.id);
                                setMemberDetailTab('payments');
                              }}
                              className={`p-6 flex justify-between items-center cursor-pointer transition-colors ${selectedMember?.id === member.id ? 'bg-orange-50' : 'hover:bg-gray-50'}`}
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-bold">{member.name} {member.nickname ? `(${member.nickname})` : ''}</p>
                                  {isNewMember(member.created_at) && (
                                    <span className="bg-green-500 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full animate-pulse">Novo</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] font-mono font-bold bg-black/5 px-1.5 py-0.5 rounded text-black/60">
                                    {member.registration_number || 'S/N'}
                                  </span>
                                  <p className="text-xs text-black/40">{member.email}</p>
                                </div>
                                <a 
                                  href={`https://wa.me/${member.phone.replace(/\D/g, '').startsWith('55') ? member.phone.replace(/\D/g, '') : '55' + member.phone.replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[10px] text-green-600 hover:text-green-700 flex items-center gap-1 mt-1 font-bold"
                                >
                                  <MessageCircle size={10} />
                                  +55 {member.phone}
                                </a>
                              </div>
                              <div className="flex items-center gap-4">
                                <span className="px-3 py-1 bg-black text-white text-[10px] font-bold uppercase rounded-full">
                                  {member.instrument}
                                </span>
                                <ChevronRight size={16} className="opacity-20" />
                              </div>
                            </div>
                          ))}
                          {members.filter(member => 
                            member.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            (member.nickname && member.nickname.toLowerCase().includes(searchTerm.toLowerCase())) ||
                            (member.registration_number && member.registration_number.toLowerCase().includes(searchTerm.toLowerCase()))
                          ).length === 0 && (
                            <div className="p-12 text-center text-black/30 italic">
                              {searchTerm ? 'Nenhum membro encontrado para esta pesquisa.' : 'Nenhum membro cadastrado.'}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Member Detail / Payment */}
                  <div className={`space-y-6 ${userRole === 'member' ? 'max-w-4xl mx-auto w-full' : ''}`}>
                    {selectedMember ? (
                      <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-white p-8 rounded-[2rem] border border-black/10 shadow-xl space-y-8"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="text-2xl font-bold uppercase tracking-tighter mb-1">{selectedMember.name}</h3>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-mono font-bold bg-black text-white px-2 py-0.5 rounded">
                                {selectedMember.registration_number || 'S/N'}
                              </span>
                              {selectedMember.nickname && (
                                <p className="text-sm font-medium text-neon-orange">"{selectedMember.nickname}"</p>
                              )}
                            </div>
                            <p className="text-sm text-black/40">{selectedMember.instrument} • Desde {new Date(selectedMember.created_at).toLocaleDateString()}</p>
                            <div className="flex flex-col gap-1 mt-2">
                              <p className="text-xs text-black/60">{selectedMember.email}</p>
                              <a 
                                href={`https://wa.me/${selectedMember.phone.replace(/\D/g, '').startsWith('55') ? selectedMember.phone.replace(/\D/g, '') : '55' + selectedMember.phone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-green-600 hover:text-green-700 flex items-center gap-1 font-bold"
                              >
                                <MessageCircle size={12} />
                                +55 {selectedMember.phone}
                              </a>
                            </div>
                            {selectedMember.birth_date && (
                              <p className="text-xs text-black/40">
                                Nascimento: {formatDate(selectedMember.birth_date)}
                              </p>
                            )}
                          </div>
                          {userRole !== 'member' && (
                            <div className="flex gap-2">
                              <button 
                                onClick={handleEditMember}
                                className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 bg-[#F5F5F0] rounded-full hover:bg-neon-orange hover:text-white transition-all"
                              >
                                {isEditing ? 'Cancelar' : 'Editar'}
                              </button>
                              {!isEditing && (
                                <button 
                                  onClick={() => setShowDeleteMemberConfirm(true)}
                                  className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 bg-red-50 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all"
                                >
                                  Excluir
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex border-b border-black/5">
                            <button 
                              onClick={() => setMemberDetailTab('payments')}
                              className={`px-4 py-2 text-xs font-bold uppercase tracking-widest transition-all border-b-2 ${memberDetailTab === 'payments' ? 'border-neon-orange text-neon-orange' : 'border-transparent text-black/40 hover:text-black/60'}`}
                            >
                              Mensalidades
                            </button>
                            <button 
                              onClick={() => setMemberDetailTab('ficha')}
                              className={`px-4 py-2 text-xs font-bold uppercase tracking-widest transition-all border-b-2 ${memberDetailTab === 'ficha' ? 'border-neon-orange text-neon-orange' : 'border-transparent text-black/40 hover:text-black/60'}`}
                            >
                              Ficha
                            </button>
                          </div>
                        )}

                        {isEditing ? (
                          <form onSubmit={handleUpdateMember} className="space-y-4 bg-[#F5F5F0]/30 p-4 rounded-2xl border border-black/5">
                            <h4 className="text-xs font-bold uppercase tracking-widest opacity-40">Editar Informações</h4>
                            <div className="space-y-3">
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-40 ml-1">Nº de Inscrição</label>
                                <input 
                                  type="text" 
                                  value={editForm.registration_number}
                                  readOnly
                                  className="w-full px-3 py-2 bg-gray-100 rounded-lg text-sm outline-none cursor-not-allowed opacity-60 font-mono"
                                />
                              </div>
                              <input 
                                type="text" 
                                value={editForm.name}
                                onChange={e => setEditForm({...editForm, name: e.target.value})}
                                className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                                placeholder="Nome"
                              />
                              <input 
                                type="text" 
                                value={editForm.nickname}
                                onChange={e => setEditForm({...editForm, nickname: e.target.value})}
                                className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                                placeholder="Apelido"
                              />
                              <input 
                                type="email" 
                                value={editForm.email}
                                onChange={e => setEditForm({...editForm, email: e.target.value})}
                                className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                                placeholder="E-mail"
                              />
                              <input 
                                type="tel" 
                                value={editForm.phone}
                                onChange={e => setEditForm({...editForm, phone: e.target.value})}
                                className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                                placeholder="Telefone"
                              />
                              <select 
                                value={editForm.instrument}
                                onChange={e => setEditForm({...editForm, instrument: e.target.value})}
                                className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                              >
                                {INSTRUMENTS.map(inst => (
                                  <option key={inst} value={inst}>{inst}</option>
                                ))}
                              </select>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-40 ml-1">Data de Nascimento</label>
                                <input 
                                  type="date" 
                                  value={editForm.birth_date}
                                  onChange={e => setEditForm({...editForm, birth_date: e.target.value})}
                                  className="w-full px-3 py-2 bg-white rounded-lg text-sm outline-none focus:ring-1 focus:ring-neon-orange"
                                />
                              </div>
                              <button 
                                disabled={loading}
                                type="submit"
                                className="w-full bg-black text-white py-2 rounded-lg font-bold text-xs uppercase hover:bg-neon-orange transition-all"
                              >
                                {loading ? 'Salvando...' : 'Salvar Alterações'}
                              </button>
                            </div>
                          </form>
                        ) : memberDetailTab === 'payments' ? (
                          <> 
                            {userRole !== 'member' && (
                              <div className="space-y-4">
                                <h4 className="text-xs font-bold uppercase tracking-widest opacity-40 flex items-center gap-2">
                                  <Plus size={14} /> Registrar Mensalidade
                                </h4>
                                <form onSubmit={handlePayment} className="grid grid-cols-2 gap-4">
                                  <select 
                                    value={paymentForm.month}
                                    onChange={e => setPaymentForm({...paymentForm, month: parseInt(e.target.value)})}
                                    className="px-3 py-2 bg-[#F5F5F0] rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-neon-orange"
                                  >
                                    {MONTHS.map((m, i) => (
                                      <option key={m} value={i + 1}>{m}</option>
                                    ))}
                                  </select>
                                  <input 
                                    type="number" 
                                    value={paymentForm.year}
                                    onChange={e => setPaymentForm({...paymentForm, year: parseInt(e.target.value)})}
                                    className="px-3 py-2 bg-[#F5F5F0] rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-neon-orange"
                                  />
                                  <div className="col-span-2">
                                  <input 
                                    type="date" 
                                    value={paymentForm.payment_date}
                                    onChange={e => setPaymentForm({...paymentForm, payment_date: e.target.value})}
                                    className="w-full px-3 py-2 bg-[#F5F5F0] rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-neon-orange"
                                  />
                                </div>
                                <div className="col-span-2 grid grid-cols-2 gap-2">
                                    <input 
                                      type="number" 
                                      value={paymentForm.amount}
                                      onChange={e => setPaymentForm({...paymentForm, amount: parseFloat(e.target.value)})}
                                      className="px-3 py-2 bg-[#F5F5F0] rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-neon-orange"
                                      placeholder="Valor R$"
                                    />
                                    <select 
                                      value={paymentForm.method}
                                      onChange={e => setPaymentForm({...paymentForm, method: e.target.value})}
                                      className="px-3 py-2 bg-[#F5F5F0] rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-neon-orange"
                                    >
                                      {PAYMENT_METHODS.map(m => (
                                        <option key={m} value={m}>{m}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <button 
                                    disabled={loading}
                                    type="submit"
                                    className="col-span-2 bg-black text-white px-4 py-2 rounded-lg font-bold text-xs uppercase hover:bg-neon-orange hover:text-white transition-all"
                                  >
                                    {loading ? '...' : 'Pagar'}
                                  </button>
                                </form>
                              </div>
                            )}

                            <div className="space-y-4">
                              <div className="flex justify-between items-center">
                                <h4 className="text-xs font-bold uppercase tracking-widest opacity-40 flex items-center gap-2">
                                  <History size={14} /> Histórico
                                </h4>
                              </div>
                              <div className="space-y-2 max-h-[250px] overflow-y-auto pr-2">
                                {memberPayments.map(p => (
                                  <div key={p.id} className="flex flex-col gap-2 p-3 bg-[#F5F5F0] rounded-xl group">
                                    <div className="flex justify-between items-center">
                                      <div>
                                        <span className="text-sm font-bold">{MONTHS[p.month - 1]} / {p.year}</span>
                                        <span className="block text-[10px] text-black/40 font-mono">{formatDate(p.payment_date)}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold uppercase bg-white/50 px-2 py-0.5 rounded-full opacity-60">{p.method}</span>
                                        <span className="text-xs font-mono text-green-600 font-bold">R$ {p.amount.toFixed(2)}</span>
                                        <div className="flex items-center gap-2 ml-2">
                                          {userRole !== 'member' && (
                                            <button 
                                              onClick={() => sendWhatsAppReceipt(selectedMember, p)}
                                              className="p-2 hover:text-green-600 transition-all text-black/40 hover:text-black/100"
                                              title="Enviar Recibo Texto"
                                            >
                                              <MessageCircle size={18} />
                                            </button>
                                          )}
                                          <button 
                                            onClick={() => generateReceiptImage(selectedMember, p)}
                                            className="p-2 hover:text-neon-orange transition-all text-black/40 hover:text-black/100"
                                            title="Gerar Recibo Foto"
                                          >
                                            <Camera size={18} />
                                          </button>
                                          {userRole !== 'member' && (
                                            <>
                                              <button 
                                                onClick={() => {
                                                  setEditingPayment(p.id);
                                                  setEditPaymentForm({ amount: p.amount, method: p.method || 'Pix' });
                                                }}
                                                className="p-2 hover:text-neon-orange transition-all text-black/40 hover:text-black/100"
                                                title="Editar"
                                              >
                                                <Plus size={18} className="rotate-45" />
                                              </button>
                                              <button 
                                                onClick={() => handleDeletePayment(p.id)}
                                                className="p-2 hover:text-red-500 transition-all text-red-400 hover:text-red-600"
                                                title="Excluir"
                                              >
                                                <Trash2 size={18} />
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    
                                    {editingPayment === p.id && (
                                      <form onSubmit={handleUpdatePayment} className="mt-2 pt-2 border-t border-black/5 flex gap-2">
                                        <input 
                                          type="number" 
                                          value={editPaymentForm.amount}
                                          onChange={e => setEditPaymentForm({...editPaymentForm, amount: parseFloat(e.target.value)})}
                                          className="w-20 px-2 py-1 bg-white rounded text-xs font-bold outline-none"
                                        />
                                        <select 
                                          value={editPaymentForm.method}
                                          onChange={e => setEditPaymentForm({...editPaymentForm, method: e.target.value})}
                                          className="flex-1 px-2 py-1 bg-white rounded text-xs font-bold outline-none"
                                        >
                                          {PAYMENT_METHODS.map(m => (
                                            <option key={m} value={m}>{m}</option>
                                          ))}
                                        </select>
                                        <button type="submit" className="bg-black text-white px-2 py-1 rounded text-[10px] font-bold uppercase">OK</button>
                                        <button type="button" onClick={() => setEditingPayment(null)} className="text-[10px] font-bold uppercase opacity-40">X</button>
                                      </form>
                                    )}
                                  </div>
                                ))}
                                {memberPayments.length === 0 && (
                                  <p className="text-xs text-black/30 italic text-center py-4">Sem pagamentos registrados.</p>
                                )}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="space-y-6">


                            {/* Hidden Receipt for Image Generation */}
                            <div id="receipt-render-container" className="fixed -left-[5000px] top-0 pointer-events-none opacity-0">
                              {receiptData && (
                                <div 
                                  ref={receiptRef}
                                  className="w-[600px] bg-white p-12 relative overflow-hidden border-8 border-black"
                                  style={{ fontFamily: 'Inter, sans-serif' }}
                                >
                                  {/* Background Decoration */}
                                  <div className="absolute top-0 right-0 w-32 h-32 bg-neon-orange/10 rounded-full -mr-16 -mt-16" />
                                  
                                  <div className="relative z-10 space-y-8">
                                    {/* Header */}
                                    <div className="text-center border-b-2 border-black pb-6">
                                      <h1 className="text-4xl font-black uppercase tracking-tighter">Bateria Auê</h1>
                                      <p className="text-sm font-bold text-neon-orange uppercase tracking-[0.3em] mt-1">Recibo de Pagamento</p>
                                    </div>

                                    {/* Receipt Details */}
                                    <div className="space-y-6 py-4">
                                      <div className="flex justify-between items-end border-b border-black/10 pb-2">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Nº Inscrição</span>
                                        <span className="text-lg font-mono font-bold">{selectedMember.registration_number || 'S/N'}</span>
                                      </div>
                                      <div className="flex justify-between items-end border-b border-black/10 pb-2">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Ritmista</span>
                                        <span className="text-xl font-bold">{selectedMember.name}</span>
                                      </div>
                                      <div className="flex justify-between items-end border-b border-black/10 pb-2">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Referência</span>
                                        <span className="text-xl font-bold">{MONTHS[receiptData.month - 1]} / {receiptData.year}</span>
                                      </div>
                                      <div className="flex justify-between items-end border-b-2 border-black pb-2 bg-black/5 p-4 rounded-lg">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Valor Pago</span>
                                        <span className="text-3xl font-mono font-black text-green-600">R$ {receiptData.amount.toFixed(2)}</span>
                                      </div>
                                      <div className="flex justify-between items-end border-b border-black/10 pb-2">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Método</span>
                                        <span className="text-lg font-bold">{receiptData.method}</span>
                                      </div>
                                      <div className="flex justify-between items-end border-b border-black/10 pb-2">
                                        <span className="text-[10px] font-bold uppercase opacity-40">Data</span>
                                        <span className="text-lg font-bold">{formatDate(receiptData.payment_date)}</span>
                                      </div>
                                    </div>

                                    {/* Footer */}
                                    <div className="pt-8 text-center space-y-4">
                                      <p className="text-[10px] font-bold uppercase opacity-60 italic">
                                        "Obrigado por fortalecer nossa bateria!"
                                      </p>
                                      <div className="flex justify-center opacity-20">
                                        <Music size={40} />
                                      </div>
                                      <div className="text-[8px] font-bold uppercase opacity-30">
                                        Gerado em: {new Date().toLocaleString()} • Sistema Auê
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="bg-[#F5F5F0] p-6 rounded-2xl border border-black/5 space-y-4 font-mono text-sm">
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Nº Inscrição</span>
                                <span className="font-bold">{selectedMember.registration_number || 'S/N'}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Nome Completo</span>
                                <span className="font-bold">{selectedMember.name}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Apelido</span>
                                <span className="font-bold">{selectedMember.nickname || '-'}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Instrumento</span>
                                <span className="font-bold">{selectedMember.instrument}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Nascimento</span>
                                <span className="font-bold">{formatDate(selectedMember.birth_date)}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Telefone</span>
                                <span className="font-bold">+55 {selectedMember.phone}</span>
                              </div>
                              <div className="flex justify-between border-b border-black/5 pb-2">
                                <span className="opacity-40 uppercase text-[10px] font-bold">E-mail</span>
                                <span className="font-bold">{selectedMember.email}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="opacity-40 uppercase text-[10px] font-bold">Data Cadastro</span>
                                <span className="font-bold">{new Date(selectedMember.created_at).toLocaleDateString()}</span>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-3">
                              {userRole !== 'member' && (
                                <button 
                                  onClick={() => sendWhatsAppFicha(selectedMember)}
                                  className="w-full bg-[#25D366] text-white py-4 rounded-xl font-bold uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-[#128C7E] transition-all shadow-lg shadow-green-500/10"
                                >
                                  <MessageCircle size={20} />
                                  Enviar Texto via WhatsApp
                                </button>
                              )}

                            </div>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center p-12 bg-white/50 border border-dashed border-black/10 rounded-[2rem] text-center">
                        <Users className="opacity-10 mb-4" size={48} />
                        <p className="text-sm text-black/30 font-bold uppercase tracking-widest">Selecione um membro <br /> para ver detalhes</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <WingsView members={members} />
              )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Notifications */}
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className={`fixed bottom-8 right-8 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 z-[100] border-2 border-black ${notification.type === 'success' ? 'bg-green-400' : 'bg-red-400'}`}
          >
            {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />} 
            <span className="font-bold text-sm uppercase tracking-tight">{notification.message}</span>
            <button onClick={() => setNotification(null)} className="ml-4 opacity-50 hover:opacity-100">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmationDialog
        isOpen={showDeletePaymentConfirm}
        message="Deseja realmente excluir este registro de pagamento? Esta ação não pode ser desfeita."
        requiresPassword={true}
        onConfirmWithPassword={confirmDeletePayment}
        onCancel={cancelDeletePayment}
      />

      <ConfirmationDialog
        isOpen={showEditMemberConfirm}
        message="Por favor, insira a senha de administrador para editar o cadastro."
        requiresPassword={true}
        onConfirmWithPassword={confirmEditMember}
        onCancel={cancelEditMember}
      />

      <ConfirmationDialog
        isOpen={showAdminPassword}
        message="Por favor, insira a senha de administrador para acessar a área de gestão."
        requiresPassword={true}
        onConfirmWithPassword={handleAdminAccess}
        onCancel={() => setShowAdminPassword(false)}
      />

      <ConfirmationDialog
        isOpen={showDeleteMemberConfirm}
        message="Tem certeza que deseja excluir este membro? Todos os pagamentos também serão apagados."
        requiresPassword={true}
        onConfirmWithPassword={handleDeleteMember}
        onCancel={() => setShowDeleteMemberConfirm(false)}
      />

      <footer className="text-center p-8 border-t border-black/5 text-sm text-black/50 flex flex-col md:flex-row justify-center items-center gap-4 md:gap-8">
        <a 
          href="https://www.instagram.com/bateriaaue" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 hover:text-neon-orange transition-colors font-semibold"
        >
          <Instagram size={16} />
          <span>@bateriaaue</span>
        </a>
        <a 
          href="https://wa.me/5581994660752" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 hover:text-green-500 transition-colors font-semibold"
        >
          <MessageCircle size={16} />
          <span>Suporte</span>
        </a>
      </footer>
    </div>
  );
}
