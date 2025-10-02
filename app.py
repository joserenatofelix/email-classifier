from flask import Flask, render_template, request, jsonify, session, redirect, url_for
import os
from werkzeug.utils import secure_filename
import classifier
import PyPDF2
import io
import json
import uuid
from datetime import datetime
import time

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['SECRET_KEY'] = 'sua-chave-secreta-aqui'  # Adicione uma chave secreta para sessions

# Criar pastas necessárias
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs('sessions', exist_ok=True)

# Extensões permitidas
ALLOWED_EXTENSIONS = {'txt', 'pdf'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def extract_text_from_pdf(file):
    """Extrai texto de arquivos PDF"""
    try:
        pdf_reader = PyPDF2.PdfReader(file)
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        return text
    except Exception as e:
        return f"Erro ao ler PDF: {str(e)}"

def save_analysis_result(result, analysis_id):
    """Salva o resultado da análise para acesso posterior"""
    try:
        result['analysis_id'] = analysis_id
        result['timestamp'] = datetime.now().isoformat()
        
        session_file = os.path.join('sessions', f'{analysis_id}.json')
        with open(session_file, 'w', encoding='utf-8') as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Erro ao salvar análise: {e}")

def load_analysis_result(analysis_id):
    """Carrega resultado da análise salva"""
    try:
        session_file = os.path.join('sessions', f'{analysis_id}.json')
        if os.path.exists(session_file):
            with open(session_file, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception as e:
        print(f"Erro ao carregar análise: {e}")
    return None

def cleanup_old_sessions():
    """Limpa sessões antigas (mais de 1 hora)"""
    try:
        current_time = time.time()
        for filename in os.listdir('sessions'):
            if filename.endswith('.json'):
                file_path = os.path.join('sessions', filename)
                file_time = os.path.getctime(file_path)
                if current_time - file_time > 3600:  # 1 hora
                    os.remove(file_path)
    except Exception as e:
        print(f"Erro na limpeza de sessões: {e}")

@app.route('/')
def index():
    """Página principal"""
    cleanup_old_sessions()  # Limpar sessões antigas
    return render_template('index.html')

@app.route('/results')
def results():
    """Página de resultados"""
    analysis_id = request.args.get('analysis_id')
    
    if not analysis_id:
        return redirect(url_for('index'))
    
    # Carregar resultado da análise
    result = load_analysis_result(analysis_id)
    
    if not result:
        return redirect(url_for('index'))
    
    return render_template('results.html', 
                         analysis_data=result,
                         analysis_id=analysis_id)

@app.route('/classify', methods=['POST'])
def classify_email():
    """Endpoint para classificação de email"""
    start_time = time.time()
    
    try:
        email_text = ""
        file_used = False
        
        # Verificar se o request tem dados
        if 'email_text' in request.form and request.form['email_text'].strip():
            email_text = request.form['email_text']
        elif 'email_file' in request.files:
            file = request.files['email_file']
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(file.filename)
                file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(file_path)
                
                # Extrair texto baseado no tipo de arquivo
                if filename.lower().endswith('.pdf'):
                    email_text = extract_text_from_pdf(open(file_path, 'rb'))
                else:  # txt file
                    with open(file_path, 'r', encoding='utf-8') as f:
                        email_text = f.read()
                
                file_used = True
                # Limpar arquivo temporário
                os.remove(file_path)
            else:
                return jsonify({
                    'success': False,
                    'error': 'Tipo de arquivo não suportado. Use .txt ou .pdf'
                }), 400
        else:
            return jsonify({
                'success': False,
                'error': 'Nenhum texto ou arquivo fornecido'
            }), 400
        
        # Processar o email
        if not email_text.strip():
            return jsonify({
                'success': False,
                'error': 'O texto do email está vazio'
            }), 400
        
        # Classificar e gerar resposta
        print("Processando email...")
        result = classifier.process_email(email_text)
        
        # Calcular tempo de processamento
        processing_time = round(time.time() - start_time, 2)
        
        # Adicionar metadados extras
        result.update({
            'success': True,
            'processing_time': processing_time,
            'file_used': file_used,
            'word_count': len(email_text.split()),
            'char_count': len(email_text),
            'timestamp': datetime.now().isoformat(),
            'analysis_id': str(uuid.uuid4())
        })
        
        # Salvar resultado para acesso na página de resultados
        save_analysis_result(result, result['analysis_id'])
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Erro no processamento: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Erro interno do servidor: {str(e)}'
        }), 500

@app.route('/api/analysis/<analysis_id>')
def get_analysis(analysis_id):
    """API para obter dados de análise específica"""
    result = load_analysis_result(analysis_id)
    
    if not result:
        return jsonify({
            'success': False,
            'error': 'Análise não encontrada'
        }), 404
    
    return jsonify({
        'success': True,
        'data': result
    })

@app.route('/api/save_results', methods=['POST'])
def save_results():
    """Endpoint para salvar resultados (para download futuro)"""
    try:
        data = request.json
        analysis_id = data.get('analysis_id')
        
        if not analysis_id:
            return jsonify({
                'success': False,
                'error': 'ID de análise não fornecido'
            }), 400
        
        # Aqui você pode implementar salvamento em banco de dados
        # Por enquanto, apenas confirmamos que a análise existe
        result = load_analysis_result(analysis_id)
        
        if not result:
            return jsonify({
                'success': False,
                'error': 'Análise não encontrada'
            }), 404
        
        return jsonify({
            'success': True,
            'message': 'Resultados salvos com sucesso',
            'saved_at': datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Erro ao salvar resultados: {str(e)}'
        }), 500

@app.route('/api/export_pdf/<analysis_id>')
def export_pdf(analysis_id):
    """Endpoint para exportar resultados em PDF"""
    try:
        result = load_analysis_result(analysis_id)
        
        if not result:
            return jsonify({
                'success': False,
                'error': 'Análise não encontrada'
            }), 404
        
        # Aqui você pode implementar geração de PDF
        # Por enquanto, retornamos os dados para o frontend gerar o PDF
        return jsonify({
            'success': True,
            'data': result,
            'message': 'Funcionalidade de PDF em desenvolvimento'
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Erro ao gerar PDF: {str(e)}'
        }), 500

@app.route('/health')
def health_check():
    """Endpoint de health check"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'version': '1.0.0'
    })

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'success': False,
        'error': 'Endpoint não encontrado'
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'success': False,
        'error': 'Erro interno do servidor'
    }), 500

@app.errorhandler(413)
def too_large(error):
    return jsonify({
        'success': False,
        'error': 'Arquivo muito grande. Tamanho máximo: 16MB'
    }), 413

from email_connector import email_monitor, EmailConnector
import json

# Configurações de email (substitua com suas credenciais)
EMAIL_CONFIG = {
    "email_address": "seu-email@gmail.com",  # ← SUBSTITUA
    "password": "sua-senha-de-app",          # ← SUBSTITUA
    "imap_server": "imap.gmail.com"
}

@app.route('/email/connect', methods=['POST'])
def connect_email():
    """Conecta à conta de email"""
    try:
        data = request.json
        email_config = {
            "email_address": data.get('email'),
            "password": data.get('password'),
            "imap_server": data.get('imap_server', 'imap.gmail.com')
        }
        
        # Testar conexão
        connector = EmailConnector()
        success = connector.connect(**email_config)
        connector.disconnect()
        
        if success:
            # Salvar configurações bem-sucedidas
            global EMAIL_CONFIG
            EMAIL_CONFIG = email_config
            return jsonify({'success': True, 'message': 'Conexão bem-sucedida!'})
        else:
            return jsonify({'success': False, 'error': 'Falha na conexão'}), 400
            
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/email/monitor/start', methods=['POST'])
def start_email_monitor():
    """Inicia monitoramento automático de emails"""
    try:
        data = request.json
        interval = data.get('interval', 300)  # 5 minutos padrão
        
        success = email_monitor.start_monitoring(
            EMAIL_CONFIG, 
            interval=interval
        )
        
        if success:
            return jsonify({
                'success': True, 
                'message': f'Monitoramento iniciado (intervalo: {interval}s)'
            })
        else:
            return jsonify({'success': False, 'error': 'Falha ao iniciar monitoramento'}), 400
            
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/email/monitor/stop', methods=['POST'])
def stop_email_monitor():
    """Para monitoramento automático"""
    try:
        email_monitor.stop_monitoring()
        return jsonify({'success': True, 'message': 'Monitoramento parado'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/email/monitor/status')
def get_monitor_status():
    """Retorna status do monitoramento"""
    try:
        stats = email_monitor.get_stats()
        return jsonify({'success': True, 'data': stats})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/email/recent', methods=['GET'])
def get_recent_emails():
    """Busca e processa emails recentes"""
    try:
        connector = EmailConnector()
        
        if not connector.connect(**EMAIL_CONFIG):
            return jsonify({'success': False, 'error': 'Falha na conexão'}), 400
        
        # Buscar emails das últimas 24 horas
        emails = connector.get_recent_emails(hours=24, limit=20)
        results = []
        
        for email_data in emails:
            analysis = connector.process_email_with_ai(email_data)
            if analysis:
                results.append(analysis)
        
        connector.disconnect()
        
        return jsonify({
            'success': True, 
            'data': results,
            'count': len(results)
        })
        
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/email/process', methods=['POST'])
def process_specific_email():
    """Processa um email específico"""
    try:
        data = request.json
        email_text = data.get('email_text')
        
        if not email_text:
            return jsonify({'success': False, 'error': 'Texto do email não fornecido'}), 400
        
        # Processar com IA
        result = process_email(email_text)
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    # Criar estrutura de pastas
    if not os.path.exists('sessions'):
        os.makedirs('sessions')
    if not os.path.exists('uploads'):
        os.makedirs('uploads')
    
    print("Iniciando servidor Flask...")
    print("Acesse: http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)