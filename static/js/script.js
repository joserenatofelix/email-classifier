class EmailClassifierApp {
    constructor() {
        this.initializeApp();
        this.bindEvents();
    }

    initializeApp() {
        this.initializeTheme();
        this.initializeCharCounter();
        this.showEmptyState();
    }

    initializeTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    }

    updateThemeIcon(theme) {
        const icon = document.querySelector('#themeToggle i');
        if (icon) {
            icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        }
    }

    initializeCharCounter() {
        const textarea = document.getElementById('emailText');
        const counter = document.getElementById('charCount');
        
        textarea.addEventListener('input', () => {
            const count = textarea.value.length;
            counter.textContent = `${count} caracteres`;
            
            if (count > 0) {
                textarea.classList.add('has-content');
            } else {
                textarea.classList.remove('has-content');
            }
        });
    }

    bindEvents() {
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        document.getElementById('emailForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });

        this.initializeFileUpload();
        this.initializeDragAndDrop();
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcon(newTheme);
    }

    initializeFileUpload() {
        const fileInput = document.getElementById('emailFile');
        const removeFile = document.getElementById('removeFile');
        const uploadPreview = document.getElementById('uploadPreview');
        const fileUploadArea = document.getElementById('fileUploadArea');

        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files[0]);
        });

        removeFile.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.clearFileSelection();
        });

        // Drag and drop events
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            fileUploadArea.addEventListener(eventName, this.preventDefaults, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            fileUploadArea.addEventListener(eventName, () => {
                fileUploadArea.classList.add('dragover');
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            fileUploadArea.addEventListener(eventName, () => {
                fileUploadArea.classList.remove('dragover');
            }, false);
        });

        fileUploadArea.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            if (files.length > 0) {
                this.handleFileSelect(files[0]);
            }
        }, false);
    }

    initializeDragAndDrop() {
        const dropArea = document.getElementById('fileUploadArea');
        
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropArea.addEventListener(eventName, this.preventDefaults, false);
            document.body.addEventListener(eventName, this.preventDefaults, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            dropArea.addEventListener(eventName, this.highlight, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropArea.addEventListener(eventName, this.unhighlight, false);
        });

        dropArea.addEventListener('drop', this.handleDrop.bind(this), false);
    }

    preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    highlight() {
        this.classList.add('dragover');
    }

    unhighlight() {
        this.classList.remove('dragover');
    }

    handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            this.handleFileSelect(files[0]);
        }
    }

    handleFileSelect(file) {
        if (!file) return;

        const validTypes = ['text/plain', 'application/pdf'];
        if (!validTypes.includes(file.type) && !file.name.match(/\.(txt|pdf)$/i)) {
            this.showError('Por favor, selecione apenas arquivos .txt ou .pdf');
            return;
        }

        const maxSize = 5 * 1024 * 1024;
        if (file.size > maxSize) {
            this.showError('O arquivo é muito grande. Tamanho máximo: 5MB');
            return;
        }

        this.updateFilePreview(file);
        document.getElementById('emailText').value = '';
    }

    updateFilePreview(file) {
        const fileName = document.getElementById('fileName');
        const fileSize = document.getElementById('fileSize');
        const uploadPreview = document.getElementById('uploadPreview');

        fileName.textContent = file.name;
        fileSize.textContent = this.formatFileSize(file.size);
        uploadPreview.classList.add('show');
    }

    clearFileSelection() {
        const fileInput = document.getElementById('emailFile');
        const uploadPreview = document.getElementById('uploadPreview');
        
        fileInput.value = '';
        uploadPreview.classList.remove('show');
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async handleFormSubmit() {
        const formData = new FormData(document.getElementById('emailForm'));
        
        if (!this.validateForm(formData)) {
            return;
        }

        try {
            this.showLoading(true);
            const result = await this.classifyEmail(formData);
            
            if (result.success) {
                this.displayResults(result);
                // Redirecionar para página de resultados
                setTimeout(() => {
                    window.location.href = `/results?analysis_id=${result.analysis_id}`;
                }, 1500);
            } else {
                this.showError(result.error);
            }
        } catch (error) {
            this.showError(error.message);
        } finally {
            this.showLoading(false);
        }
    }

    validateForm(formData) {
        const emailText = formData.get('email_text');
        const emailFile = formData.get('email_file');

        if (!emailText.trim() && (!emailFile || emailFile.size === 0)) {
            this.showError('Por favor, insira o texto do email ou selecione um arquivo.');
            return false;
        }

        if (emailText.trim().length < 10 && emailText.trim().length > 0) {
            this.showError('O texto do email deve ter pelo menos 10 caracteres.');
            return false;
        }

        return true;
    }

    async classifyEmail(formData) {
        const response = await fetch('/classify', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Erro ao processar a requisição');
        }

        return data;
    }

    displayResults(data) {
        const isProductive = data.category === 'Produtivo';
        const confidence = data.confidence;
        
        const resultsHTML = `
            <div class="result-item">
                <div class="category-badge ${isProductive ? 'category-productive' : 'category-unproductive'}">
                    <i class="fas ${isProductive ? 'fa-cogs' : 'fa-coffee'}"></i>
                    ${data.category}
                </div>
                
                <div class="confidence-meter">
                    <p><strong>Confiança da classificação:</strong> ${confidence}%</p>
                    <div class="confidence-bar">
                        <div class="confidence-fill" style="width: ${confidence}%"></div>
                    </div>
                </div>
                
                <div class="text-preview">
                    <p><strong>Texto processado:</strong></p>
                    <p class="preview-text">"${data.processed_text}"</p>
                </div>

                <div class="analysis-details">
                    <p><strong>Ticket:</strong> #${data.ticket_number}</p>
                    <p><strong>Tempo de processamento:</strong> ${data.processing_time}s</p>
                    <p><strong>Palavras identificadas:</strong> ${data.total_keywords_found}</p>
                </div>
            </div>
            
            <div class="response-section">
                <h4><i class="fas fa-reply"></i> Resposta Sugerida (${data.response_type}):</h4>
                <div class="response-box">
                    <pre>${data.response}</pre>
                    <button class="copy-btn" onclick="app.copyToClipboard('${this.escapeHtml(data.response)}')">
                        <i class="fas fa-copy"></i> Copiar Resposta
                    </button>
                </div>
            </div>
            
            <div class="actions">
                <div class="redirect-notice">
                    <i class="fas fa-info-circle"></i>
                    <span>Redirecionando para análise detalhada...</span>
                </div>
            </div>
        `;
        
        document.getElementById('resultsContent').innerHTML = resultsHTML;
        document.getElementById('resultsSection').style.display = 'block';
        
        document.getElementById('resultsSection').scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });

        this.animateConfidenceBar();
    }

    animateConfidenceBar() {
        setTimeout(() => {
            const fill = document.querySelector('.confidence-fill');
            if (fill) {
                fill.style.transition = 'width 1s ease-in-out';
            }
        }, 100);
    }

    showEmptyState() {
        const emptyStateHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <h4>Nenhuma análise realizada</h4>
                <p>Envie um email para ver os resultados da classificação</p>
            </div>
        `;
        document.getElementById('resultsContent').innerHTML = emptyStateHTML;
    }

    showError(message) {
        const errorHTML = `
            <div class="error-message">
                <i class="fas fa-exclamation-triangle"></i>
                <strong>Erro:</strong> ${message}
            </div>
            <button class="modern-btn" onclick="app.resetForm()">
                <i class="fas fa-redo"></i> Tentar Novamente
            </button>
        `;
        document.getElementById('resultsContent').innerHTML = errorHTML;
        document.getElementById('resultsSection').style.display = 'block';
        document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
    }

    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        const submitBtn = document.getElementById('submitBtn');
        const btnLoader = document.getElementById('btnLoader');
        
        if (show) {
            overlay.classList.add('show');
            submitBtn.disabled = true;
            btnLoader.classList.add('show');
        } else {
            overlay.classList.remove('show');
            submitBtn.disabled = false;
            btnLoader.classList.remove('show');
        }
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            this.showCopyFeedback();
        }).catch(() => {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showCopyFeedback();
        });
    }

    showCopyFeedback() {
        const btn = event.target.closest('.copy-btn');
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check"></i> Copiado!';
        btn.style.background = '#10b981';
        
        setTimeout(() => {
            btn.innerHTML = originalHtml;
            btn.style.background = '';
        }, 2000);
    }

    resetForm() {
        document.getElementById('emailForm').reset();
        this.clearFileSelection();
        document.getElementById('charCount').textContent = '0 caracteres';
        document.getElementById('emailText').classList.remove('has-content');
        this.showEmptyState();
        document.getElementById('emailText').focus();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Inicializar aplicação quando o DOM estiver carregado
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EmailClassifierApp();
    initializeWhatsAppFloat(); // Inicializar o WhatsApp Float aqui também
});

// Estilos dinâmicos
const style = document.createElement('style');
style.textContent = `
    .modern-textarea.has-content {
        border-color: #10b981;
        background: rgba(16, 185, 129, 0.02);
    }
    
    .redirect-notice {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 1rem;
        background: rgba(59, 130, 246, 0.1);
        border: 1px solid rgba(59, 130, 246, 0.2);
        border-radius: 8px;
        color: #3b82f6;
        margin-top: 1rem;
    }
    
    .redirect-notice i {
        font-size: 1.2rem;
    }
    
    .analysis-details {
        margin-top: 1rem;
        padding: 1rem;
        background: rgba(99, 102, 241, 0.05);
        border-radius: 8px;
        border-left: 4px solid #6366f1;
    }
    
    .analysis-details p {
        margin: 0.25rem 0;
        color: #6b7280;
    }
    
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    
    .result-item {
        animation: fadeInUp 0.6s ease;
    }
`;
document.head.appendChild(style);

// WhatsApp Floating Button Functionality
class WhatsAppFloat {
    constructor() {
        this.isOpen = false;
        this.hasNotification = true;
        this.initializeWhatsApp();
    }

    initializeWhatsApp() {
        this.bindWhatsAppEvents();
        this.showNotification();
    }

    bindWhatsAppEvents() {
        // WhatsApp icon click
        const whatsappIcon = document.querySelector('.whatsapp-icon');
        if (whatsappIcon) {
            whatsappIcon.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleModal();
            });
        }

        // Close modal
        const closeBtn = document.getElementById('whatsappClose');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.closeModal();
            });
        }

        // Close modal when clicking outside
        const modal = document.getElementById('whatsappModal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === e.currentTarget) {
                    this.closeModal();
                }
            });
        }

        // Quick action buttons
        document.querySelectorAll('.quick-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const question = e.target.getAttribute('data-question');
                this.handleQuickQuestion(question);
            });
        });

        // Send message
        const sendBtn = document.getElementById('sendWhatsApp');
        if (sendBtn) {
            sendBtn.addEventListener('click', () => {
                this.sendMessage();
            });
        }

        // Enter key to send message
        const messageInput = document.getElementById('whatsappMessage');
        if (messageInput) {
            messageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.sendMessage();
                }
            });
        }

        // Prevent modal close when clicking inside content
        const modalContent = document.querySelector('.whatsapp-modal-content');
        if (modalContent) {
            modalContent.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    }

    toggleModal() {
        const modal = document.getElementById('whatsappModal');
        if (!modal) return;
        
        if (this.isOpen) {
            this.closeModal();
        } else {
            this.openModal();
        }
    }

    openModal() {
        const modal = document.getElementById('whatsappModal');
        if (!modal) return;
        
        modal.classList.add('show');
        this.isOpen = true;
        this.hideNotification();
        
        // Focus no input
        setTimeout(() => {
            const messageInput = document.getElementById('whatsappMessage');
            if (messageInput) {
                messageInput.focus();
            }
        }, 300);
    }

    closeModal() {
        const modal = document.getElementById('whatsappModal');
        if (!modal) return;
        
        modal.classList.remove('show');
        this.isOpen = false;
    }

    showNotification() {
        if (this.hasNotification) {
            const whatsappIcon = document.querySelector('.whatsapp-icon');
            if (!whatsappIcon) return;
            
            const existingBadge = whatsappIcon.querySelector('.notification-badge');
            
            if (!existingBadge) {
                const badge = document.createElement('div');
                badge.className = 'notification-badge';
                badge.textContent = '1';
                whatsappIcon.appendChild(badge);
            }
        }
    }

    hideNotification() {
        const badge = document.querySelector('.notification-badge');
        if (badge) {
            badge.remove();
            this.hasNotification = false;
        }
    }

    handleQuickQuestion(question) {
        const messageInput = document.getElementById('whatsappMessage');
        if (messageInput) {
            messageInput.value = question;
            this.sendMessage();
        }
    }

    sendMessage() {
        const messageInput = document.getElementById('whatsappMessage');
        if (!messageInput) return;
        
        const message = messageInput.value.trim();
        
        if (!message) return;

        // Abrir WhatsApp com a mensagem
        this.openWhatsApp('chat', message);
        
        // Limpar input
        messageInput.value = '';
    }

    openWhatsApp(action, message = '') {
        // ✅ SUBSTITUA ESTE NÚMERO PELO SEU NÚMERO REAL
        const phoneNumber = '5511999999999'; // Formato: 55 + DDD + número
        const defaultMessage = 'Olá! Gostaria de mais informações sobre o EmailClassifier AI.';
        const finalMessage = message || defaultMessage;
        const encodedMessage = encodeURIComponent(finalMessage);
        
        let url = '';
        
        if (action === 'chat') {
            url = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;
        } else if (action === 'call') {
            url = `tel:${phoneNumber}`;
        }
        
        // Fechar modal antes de redirecionar
        this.closeModal();
        
        // Aguardar um pouco para a animação do modal fechar
        setTimeout(() => {
            window.open(url, '_blank');
        }, 300);
    }
}

// Inicializar o WhatsApp Float
function initializeWhatsAppFloat() {
    window.whatsAppFloat = new WhatsAppFloat();
}

// Adicionar método global para abrir WhatsApp
if (typeof window.app !== 'undefined') {
    window.app.openWhatsApp = function(action, message = '') {
        if (window.whatsAppFloat) {
            window.whatsAppFloat.openWhatsApp(action, message);
        }
    };
}

// ===== CAIXA DE ENTRADA INTELIGENTE =====

// Caixa de Entrada Inteligente
class InboxManager {
    constructor() {
        this.connected = false;
        this.emails = [];
        this.currentFilter = 'all';
        this.initializeInbox();
    }

    initializeInbox() {
        this.bindInboxEvents();
        this.checkExistingConnection();
    }

    bindInboxEvents() {
        // Forms de conexão
        document.getElementById('gmailConnectForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.connectGmail();
        });

        document.getElementById('outlookConnectForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.connectOutlook();
        });

        // Controles
        document.getElementById('scanInbox').addEventListener('click', () => {
            this.scanInbox();
        });

        document.getElementById('autoScan').addEventListener('click', () => {
            this.toggleAutoScan();
        });

        document.getElementById('disconnectBtn').addEventListener('click', () => {
            this.disconnect();
        });

        document.getElementById('refreshInbox').addEventListener('click', () => {
            this.scanInbox();
        });

        // Filtros
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setFilter(e.target.dataset.filter);
            });
        });
    }

    async connectGmail() {
        const form = document.getElementById('gmailConnectForm');
        const inputs = form.querySelectorAll('input');
        
        const credentials = {
            email: inputs[0].value,
            password: inputs[1].value,
            imap_server: 'imap.gmail.com'
        };

        await this.connectEmail(credentials);
    }

    async connectOutlook() {
        const form = document.getElementById('outlookConnectForm');
        const inputs = form.querySelectorAll('input');
        
        const credentials = {
            email: inputs[0].value,
            password: inputs[1].value,
            imap_server: 'outlook.office365.com'
        };

        await this.connectEmail(credentials);
    }

    async connectEmail(credentials) {
        try {
            this.showLoading(true);
            
            const response = await fetch('/email/connect', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(credentials)
            });

            const data = await response.json();

            if (data.success) {
                this.connected = true;
                this.showConnectionStatus(credentials.email);
                this.showNotification('Conectado com sucesso!', 'success');
            } else {
                this.showNotification(`${data.error}`, 'error');
            }
        } catch (error) {
            this.showNotification('Erro na conexão', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async scanInbox() {
        if (!this.connected) {
            this.showNotification('Conecte-se primeiro', 'warning');
            return;
        }

        try {
            this.showInboxLoading(true);
            
            const response = await fetch('/email/recent');
            const data = await response.json();

            if (data.success) {
                this.emails = data.data;
                this.renderEmails();
                this.updateStats();
                this.showNotification(`${data.count} emails analisados`, 'success');
            } else {
                this.showNotification(`${data.error}`, 'error');
            }
        } catch (error) {
            this.showNotification('Erro ao analisar caixa de entrada', 'error');
        } finally {
            this.showInboxLoading(false);
        }
    }

    renderEmails() {
        const emailList = document.getElementById('emailList');
        const filteredEmails = this.getFilteredEmails();

        if (filteredEmails.length === 0) {
            emailList.innerHTML = `
                <div class="empty-inbox">
                    <i class="fas fa-inbox"></i>
                    <h5>Nenhum email encontrado</h5>
                    <p>Nenhum email corresponde ao filtro selecionado</p>
                </div>
            `;
            return;
        }

        emailList.innerHTML = filteredEmails.map(email => this.renderEmailItem(email)).join('');
    }

    renderEmailItem(email) {
        const category = email.category?.toLowerCase();
        const categoryClass = category === 'produtivo' ? 'category-productive' : 'category-unproductive';
        const categoryIcon = category === 'produtivo' ? 'fa-cogs' : 'fa-coffee';
        
        // Extrair iniciais do remetente
        const senderInitials = this.getInitials(email.email_from);
        
        // Formatar data
        const time = this.formatTime(email.email_date);

        return `
            <div class="email-item" data-email-id="${email.email_id}">
                <div class="email-avatar">
                    ${senderInitials}
                </div>
                <div class="email-content">
                    <div class="email-header">
                        <h4 class="email-sender">${this.escapeHtml(email.email_from)}</h4>
                        <span class="email-time">${time}</span>
                    </div>
                    <h3 class="email-subject">${this.escapeHtml(email.email_subject)}</h3>
                    <p class="email-preview">${this.escapeHtml(email.processed_text)}</p>
                    <div class="email-meta">
                        <span class="email-category ${categoryClass}">
                            <i class="fas ${categoryIcon}"></i>
                            ${email.category}
                        </span>
                        <span class="email-confidence">
                            <i class="fas fa-chart-line"></i>
                            ${email.confidence}% confiança
                        </span>
                    </div>
                </div>
            </div>
        `;
    }

    getFilteredEmails() {
        switch (this.currentFilter) {
            case 'productive':
                return this.emails.filter(email => email.category === 'Produtivo');
            case 'unproductive':
                return this.emails.filter(email => email.category === 'Improdutivo');
            case 'unread':
                return this.emails.filter(email => email.unread);
            default:
                return this.emails;
        }
    }

    setFilter(filter) {
        this.currentFilter = filter;
        
        // Atualizar UI dos botões
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.renderEmails();
    }

    updateStats() {
        const productiveCount = this.emails.filter(e => e.category === 'Produtivo').length;
        const unproductiveCount = this.emails.filter(e => e.category === 'Improdutivo').length;
        const totalCount = this.emails.length;
        const efficiency = totalCount > 0 ? Math.round((productiveCount / totalCount) * 100) : 0;

        document.getElementById('productiveCount').textContent = productiveCount;
        document.getElementById('unproductiveCount').textContent = unproductiveCount;
        document.getElementById('totalEmails').textContent = totalCount;
        document.getElementById('efficiencyRate').textContent = `${efficiency}%`;

        // Atualizar contadores dos filtros
        document.getElementById('countAll').textContent = totalCount;
        document.getElementById('countProductive').textContent = productiveCount;
        document.getElementById('countUnproductive').textContent = unproductiveCount;
        document.getElementById('countUnread').textContent = this.emails.filter(e => e.unread).length;
    }

    showConnectionStatus(email) {
        document.querySelector('.quick-connect').style.display = 'none';
        document.getElementById('connectionStatus').style.display = 'block';
        document.getElementById('inboxStats').style.display = 'block';
        document.getElementById('inboxView').style.display = 'block';
        
        document.getElementById('connectedEmail').textContent = email;
        document.getElementById('lastSync').textContent = 'Agora';
    }

    showInboxLoading(show) {
        const loading = document.getElementById('inboxLoading');
        const emailList = document.getElementById('emailList');
        
        if (show) {
            loading.style.display = 'block';
            emailList.style.display = 'none';
        } else {
            loading.style.display = 'none';
            emailList.style.display = 'block';
        }
    }

    showLoading(show) {
        // Implementar loading global se necessário
    }

    showNotification(message, type = 'info') {
        // Implementar sistema de notificações toast
        console.log(`${type}: ${message}`);
        
        // Notificação simples
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
            color: white;
            border-radius: 8px;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    disconnect() {
        this.connected = false;
        this.emails = [];
        
        document.querySelector('.quick-connect').style.display = 'block';
        document.getElementById('connectionStatus').style.display = 'none';
        document.getElementById('inboxStats').style.display = 'none';
        document.getElementById('inboxView').style.display = 'none';
        
        this.showNotification('Desconectado', 'info');
    }

    // Utilitários
    getInitials(text) {
        const matches = text.match(/\b(\w)/g);
        return matches ? matches.join('').toUpperCase().substring(0, 2) : '??';
    }

    formatTime(dateString) {
        if (!dateString) return 'Data desconhecida';
        
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'Agora';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}min`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
        
        return date.toLocaleDateString('pt-BR');
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    checkExistingConnection() {
        // Verificar se já existe conexão salva
        // Implementar lógica de persistência se necessário
    }

    toggleAutoScan() {
        // Implementar monitoramento automático
        this.showNotification('Modo automático em desenvolvimento', 'info');
    }
}

// Inicializar gerenciador de caixa de entrada
function initializeInboxManager() {
    window.inboxManager = new InboxManager();
}

// Adicionar à inicialização principal
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EmailClassifierApp();
    initializeWhatsAppFloat();
    initializeInboxManager(); // Inicializar caixa de entrada
});