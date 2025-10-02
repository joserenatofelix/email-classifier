class ResultsPage {
    constructor() {
        this.initializePage();
        this.bindEvents();
        this.loadResults();
    }

    initializePage() {
        this.initializeTheme();
        this.initializeChart();
    }

    initializeTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    }

    updateThemeIcon(theme) {
        const icon = document.querySelector('#themeToggle i');
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }

    initializeChart() {
        const ctx = document.getElementById('analysisChart').getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Produtivo', 'Improdutivo'],
                datasets: [{
                    data: [50, 50],
                    backgroundColor: ['#10b981', '#f59e0b'],
                    borderWidth: 0,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.label}: ${context.parsed}%`;
                            }
                        }
                    }
                },
                animation: {
                    animateScale: true,
                    animateRotate: true
                }
            }
        });
    }

    bindEvents() {
        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Copy response
        document.getElementById('copyResponseBtn').addEventListener('click', () => {
            this.copyResponse();
        });

        // Edit response
        document.getElementById('editResponseBtn').addEventListener('click', () => {
            this.openEditModal();
        });

        // View original email
        document.getElementById('viewOriginalBtn').addEventListener('click', () => {
            this.openEmailModal();
        });

        // Modal events
        document.getElementById('modalClose').addEventListener('click', () => {
            this.closeModal('emailModal');
        });

        document.getElementById('editModalClose').addEventListener('click', () => {
            this.closeModal('editModal');
        });

        document.getElementById('cancelEditBtn').addEventListener('click', () => {
            this.closeModal('editModal');
        });

        document.getElementById('saveEditBtn').addEventListener('click', () => {
            this.saveEditedResponse();
        });

        document.getElementById('copyEmailBtn').addEventListener('click', () => {
            this.copyEmailContent();
        });

        // Action buttons
        document.getElementById('newAnalysisBtn').addEventListener('click', () => {
            window.location.href = "{{ url_for('index') }}";
        });

        document.getElementById('saveResultsBtn').addEventListener('click', () => {
            this.saveResults();
        });

        document.getElementById('shareResultsBtn').addEventListener('click', () => {
            this.shareResults();
        });

        document.getElementById('exportPdfBtn').addEventListener('click', () => {
            this.exportToPdf();
        });

        // Close modals on outside click
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                e.target.classList.remove('show');
            }
        });
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcon(newTheme);
    }

    async loadResults() {
        try {
            this.showLoading(true);
            
            // Simular carregamento de dados (substituir por chamada real à API)
            await this.simulateDataLoading();
            
            // Atualizar UI com dados
            this.updateUIWithData();
            
        } catch (error) {
            console.error('Erro ao carregar resultados:', error);
            this.showError('Erro ao carregar resultados da análise');
        } finally {
            this.showLoading(false);
        }
    }

    async simulateDataLoading() {
        return new Promise(resolve => {
            setTimeout(resolve, 1500);
        });
    }

    updateUIWithData() {
        // Dados de exemplo (substituir por dados reais da sua aplicação)
        const analysisData = {
            category: 'Produtivo',
            confidence: 87,
            response: `Prezado cliente,\n\nAgradecemos seu contato sobre o problema no sistema de pagamentos. Nossa equipe técnica já foi notificada e está trabalhando para resolver a situação o mais breve possível.\n\nVocê pode acompanhar o status do chamado através do ticket #4562. Em caso de urgência, entre em contato pelo nosso canal de suporte prioritário.\n\nAtenciosamente,\nEquipe de Suporte`,
            emailContent: `Assunto: Problema crítico no sistema de pagamentos\n\nPrezados,\n\nEstou enfrentando um problema grave no sistema de pagamentos desde ontem à noite. As transações não estão sendo processadas e isso está impactando diretamente nossas operações.\n\nJá tentei reiniciar o sistema e verificar a conexão, mas o problema persiste. Solicito urgência no atendimento pois estamos com vendas paradas.\n\nAtenciosamente,\nJoão Silva\nGerente Financeiro`,
            processingTime: '2.3s',
            wordCount: 145,
            keywords: 8,
            productiveScore: 87,
            unproductiveScore: 13
        };

        // Atualizar elementos da UI
        this.updateCategory(analysisData.category, analysisData.confidence);
        this.updateConfidence(analysisData.confidence);
        this.updateResponse(analysisData.response);
        this.updateEmailContent(analysisData.emailContent);
        this.updateStats(analysisData);
        this.updateChart(analysisData.productiveScore, analysisData.unproductiveScore);
        this.updateRecommendations(analysisData.category, analysisData.confidence);
    }

    updateCategory(category, confidence) {
        const categoryValue = document.getElementById('categoryValue');
        const categoryDisplay = document.getElementById('categoryDisplay');
        const categoryBadge = categoryDisplay.querySelector('.category-badge');
        const categoryText = categoryDisplay.querySelector('.category-text');
        const categoryIcon = categoryDisplay.querySelector('i');

        categoryValue.textContent = category;
        
        categoryBadge.className = `category-badge large ${category.toLowerCase()}`;
        categoryText.textContent = category;
        categoryIcon.className = category === 'Produtivo' ? 'fas fa-cogs' : 'fas fa-coffee';
    }

    updateConfidence(confidence) {
        const confidenceValue = document.getElementById('confidenceValue');
        const confidencePercent = document.getElementById('confidencePercent');
        const confidenceFill = document.getElementById('confidenceFill');

        confidenceValue.textContent = `${confidence}%`;
        confidencePercent.textContent = `${confidence}%`;
        confidenceFill.style.width = `${confidence}%`;

        // Adicionar classe de cor baseada na confiança
        if (confidence >= 80) {
            confidenceFill.style.background = 'linear-gradient(90deg, #10b981, #059669)';
        } else if (confidence >= 60) {
            confidenceFill.style.background = 'linear-gradient(90deg, #f59e0b, #d97706)';
        } else {
            confidenceFill.style.background = 'linear-gradient(90deg, #ef4444, #dc2626)';
        }
    }

    updateResponse(response) {
        const responseText = document.getElementById('responseText');
        const responseLength = document.getElementById('responseLength');

        responseText.innerHTML = `<p>${response.replace(/\n/g, '</p><p>')}</p>`;
        responseLength.textContent = `${response.length} caracteres`;
    }

    updateEmailContent(content) {
        const emailContentPreview = document.getElementById('emailContentPreview');
        const fullEmailContent = document.getElementById('fullEmailContent');
        const emailLength = document.getElementById('emailLength');
        const wordCount = document.getElementById('wordCount');

        // Extrair assunto (primeira linha)
        const lines = content.split('\n');
        const subject = lines[0].replace('Assunto: ', '');
        document.getElementById('emailSubject').textContent = subject || 'Sem assunto';

        emailContentPreview.textContent = content;
        fullEmailContent.textContent = content;
        emailLength.textContent = `${content.length} caracteres`;
        wordCount.textContent = content.split(/\s+/).length;
    }

    updateStats(data) {
        document.getElementById('responseTimeValue').textContent = data.processingTime;
        document.getElementById('analysisTime').textContent = new Date().toLocaleString('pt-BR');
        document.getElementById('keywordsCount').textContent = data.keywords;
        document.getElementById('processingTime').textContent = data.processingTime;
        document.getElementById('productiveScore').textContent = `${data.productiveScore}%`;
        document.getElementById('unproductiveScore').textContent = `${data.unproductiveScore}%`;
    }

    updateChart(productiveScore, unproductiveScore) {
        this.chart.data.datasets[0].data = [productiveScore, unproductiveScore];
        this.chart.update();
    }

    updateRecommendations(category, confidence) {
        const recommendationsList = document.getElementById('recommendationsList');
        let recommendations = [];

        if (category === 'Produtivo') {
            recommendations = [
                'Priorize o atendimento deste email',
                'Encaminhe para a equipe técnica responsável',
                'Mantenha o cliente informado sobre o andamento',
                'Registre o ticket de suporte'
            ];
        } else {
            recommendations = [
                'Responda com agradecimento padrão',
                'Não é necessário acionar equipe técnica',
                'Mantenha o arquivo para registro',
                'Considere usar resposta automática'
            ];
        }

        if (confidence < 70) {
            recommendations.push('Revisão manual recomendada devido à baixa confiança');
        }

        recommendationsList.innerHTML = recommendations.map(rec => `
            <div class="recommendation">
                <i class="fas fa-info-circle"></i>
                <span>${rec}</span>
            </div>
        `).join('');
    }

    copyResponse() {
        const responseText = document.getElementById('responseText').textContent;
        this.copyToClipboard(responseText);
        this.showFeedback('copyResponseBtn', 'Resposta copiada!');
    }

    copyEmailContent() {
        const emailContent = document.getElementById('fullEmailContent').textContent;
        this.copyToClipboard(emailContent);
        this.showFeedback('copyEmailBtn', 'Conteúdo copiado!');
    }

    openEditModal() {
        const responseText = document.getElementById('responseText').textContent;
        document.getElementById('editResponseText').value = responseText;
        this.openModal('editModal');
    }

    openEmailModal() {
        this.openModal('emailModal');
    }

    openModal(modalId) {
        document.getElementById(modalId).classList.add('show');
    }

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('show');
    }

    saveEditedResponse() {
        const editedText = document.getElementById('editResponseText').value;
        document.getElementById('responseText').innerHTML = `<p>${editedText.replace(/\n/g, '</p><p>')}</p>`;
        document.getElementById('responseLength').textContent = `${editedText.length} caracteres`;
        this.closeModal('editModal');
        this.showFeedback('editResponseBtn', 'Resposta atualizada!');
    }

    async saveResults() {
        // Implementar lógica de salvamento
        this.showFeedback('saveResultsBtn', 'Resultados salvos!');
    }

    async shareResults() {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Resultados da Análise de Email',
                    text: 'Confira os resultados da análise automática de email',
                    url: window.location.href
                });
            } catch (error) {
                console.log('Compartilhamento cancelado');
            }
        } else {
            this.copyToClipboard(window.location.href);
            this.showFeedback('shareResultsBtn', 'Link copiado!');
        }
    }

    async exportToPdf() {
        // Implementar exportação para PDF
        this.showFeedback('exportPdfBtn', 'Exportando PDF...');
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).catch(() => {
            // Fallback para navegadores mais antigos
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
        });
    }

    showFeedback(buttonId, message) {
        const button = document.getElementById(buttonId);
        const originalText = button.innerHTML;
        
        button.innerHTML = `<i class="fas fa-check"></i> ${message}`;
        button.disabled = true;
        
        setTimeout(() => {
            button.innerHTML = originalText;
            button.disabled = false;
        }, 2000);
    }

    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (show) {
            overlay.classList.add('show');
        } else {
            overlay.classList.remove('show');
        }
    }

    showError(message) {
        alert(message); // Substituir por um toast/notification mais elegante
    }
}

// Inicializar a página quando o DOM estiver carregado
document.addEventListener('DOMContentLoaded', () => {
    window.resultsPage = new ResultsPage();
});