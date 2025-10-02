import imaplib
import email
from email.header import decode_header
import os
import time
from datetime import datetime, timedelta
import threading
from classifier import process_email
import json

class EmailConnector:
    def __init__(self):
        self.connected = False
        self.mail = None
        self.processed_emails = set()
        
    def connect(self, email_address, password, imap_server="imap.gmail.com"):
        """Conecta à conta de email via IMAP"""
        try:
            print(f"📧 Conectando à conta: {email_address}")
            
            # Conexão IMAP
            self.mail = imaplib.IMAP4_SSL(imap_server)
            self.mail.login(email_address, password)
            
            # Selecionar inbox
            self.mail.select("inbox")
            
            self.connected = True
            print("✅ Conectado com sucesso!")
            return True
            
        except Exception as e:
            print(f"❌ Erro na conexão: {e}")
            return False
    
    def disconnect(self):
        """Desconecta da conta de email"""
        if self.mail:
            try:
                self.mail.close()
                self.mail.logout()
                self.connected = False
                print("🔒 Desconectado da conta de email")
            except:
                pass
    
    def get_unread_emails(self, limit=10):
        """Busca emails não lidos"""
        if not self.connected:
            return []
        
        try:
            # Buscar emails não lidos
            status, messages = self.mail.search(None, 'UNSEEN')
            if status != 'OK':
                return []
            
            email_ids = messages[0].split()
            emails = []
            
            # Pegar os últimos 'limit' emails
            for email_id in email_ids[-limit:]:
                email_data = self._fetch_email(email_id)
                if email_data:
                    emails.append(email_data)
            
            return emails
            
        except Exception as e:
            print(f"❌ Erro ao buscar emails: {e}")
            return []
    
    def get_recent_emails(self, hours=24, limit=20):
        """Busca emails recentes (últimas X horas)"""
        if not self.connected:
            return []
        
        try:
            # Calcular data limite
            date_since = (datetime.now() - timedelta(hours=hours)).strftime("%d-%b-%Y")
            
            # Buscar emails recentes
            status, messages = self.mail.search(None, f'(SINCE "{date_since}")')
            if status != 'OK':
                return []
            
            email_ids = messages[0].split()
            emails = []
            
            for email_id in email_ids[-limit:]:
                # Verificar se já processamos este email
                if email_id in self.processed_emails:
                    continue
                    
                email_data = self._fetch_email(email_id)
                if email_data:
                    emails.append(email_data)
                    self.processed_emails.add(email_id)
            
            return emails
            
        except Exception as e:
            print(f"❌ Erro ao buscar emails recentes: {e}")
            return []
    
    def _fetch_email(self, email_id):
        """Busca dados de um email específico"""
        try:
            # Fetch do email
            status, msg_data = self.mail.fetch(email_id, '(RFC822)')
            if status != 'OK':
                return None
            
            # Parse do email
            msg = email.message_from_bytes(msg_data[0][1])
            
            # Decodificar assunto
            subject, encoding = decode_header(msg["Subject"])[0]
            if isinstance(subject, bytes):
                subject = subject.decode(encoding if encoding else 'utf-8')
            
            # Decodificar remetente
            from_, encoding = decode_header(msg.get("From"))[0]
            if isinstance(from_, bytes):
                from_ = from_.decode(encoding if encoding else 'utf-8')
            
            # Extrair corpo do email
            body = self._extract_body(msg)
            
            email_data = {
                'id': email_id.decode(),
                'subject': subject or '(Sem assunto)',
                'from': from_,
                'date': msg.get("Date"),
                'body': body,
                'read': False
            }
            
            return email_data
            
        except Exception as e:
            print(f"❌ Erro ao processar email {email_id}: {e}")
            return None
    
    def _extract_body(self, msg):
        """Extrai o corpo do email"""
        body = ""
        
        if msg.is_multipart():
            for part in msg.walk():
                content_type = part.get_content_type()
                content_disposition = str(part.get("Content-Disposition"))
                
                # Ignorar anexos
                if "attachment" in content_disposition:
                    continue
                
                if content_type == "text/plain":
                    body = part.get_payload(decode=True).decode()
                    break
                elif content_type == "text/html":
                    # Se não tiver texto plano, usar HTML
                    html_body = part.get_payload(decode=True).decode()
                    # Simplificar HTML (remover tags)
                    import re
                    body = re.sub('<[^<]+?>', '', html_body)
                    break
        else:
            # Email não multipart
            content_type = msg.get_content_type()
            if content_type == "text/plain":
                body = msg.get_payload(decode=True).decode()
            elif content_type == "text/html":
                html_body = msg.get_payload(decode=True).decode()
                import re
                body = re.sub('<[^<]+?>', '', html_body)
        
        return body.strip()
    
    def process_email_with_ai(self, email_data):
        """Processa um email com o classificador AI"""
        try:
            # Combinar assunto e corpo para análise
            email_text = f"Assunto: {email_data['subject']}\n\n{email_data['body']}"
            
            # Classificar com IA
            analysis_result = process_email(email_text)
            
            # Adicionar metadados do email
            analysis_result.update({
                'email_id': email_data['id'],
                'email_subject': email_data['subject'],
                'email_from': email_data['from'],
                'email_date': email_data['date'],
                'processed_at': datetime.now().isoformat()
            })
            
            return analysis_result
            
        except Exception as e:
            print(f"❌ Erro ao processar email com IA: {e}")
            return None
    
    def mark_as_read(self, email_id):
        """Marca email como lido"""
        if not self.connected:
            return False
        
        try:
            self.mail.store(email_id, '+FLAGS', '\\Seen')
            return True
        except:
            return False
    
    def auto_process_emails(self, callback=None):
        """Processa automaticamente novos emails"""
        if not self.connected:
            return []
        
        try:
            # Buscar emails não processados
            unread_emails = self.get_unread_emails(limit=10)
            results = []
            
            for email_data in unread_emails:
                print(f"📨 Processando email: {email_data['subject'][:50]}...")
                
                # Processar com IA
                analysis = self.process_email_with_ai(email_data)
                
                if analysis:
                    results.append(analysis)
                    
                    # Marcar como lido
                    self.mark_as_read(email_data['id'])
                    
                    # Callback para notificação
                    if callback:
                        callback(analysis)
            
            return results
            
        except Exception as e:
            print(f"❌ Erro no processamento automático: {e}")
            return []

# Serviço de monitoramento em background
class EmailMonitor:
    def __init__(self):
        self.connector = EmailConnector()
        self.monitoring = False
        self.thread = None
        
    def start_monitoring(self, email_config, interval=300, callback=None):
        """Inicia monitoramento automático"""
        if self.monitoring:
            print("⚠️ Monitoramento já está ativo")
            return False
        
        # Conectar
        if not self.connector.connect(**email_config):
            return False
        
        self.monitoring = True
        self.callback = callback
        
        def monitor_loop():
            while self.monitoring:
                try:
                    print(f"🔍 Verificando novos emails... {datetime.now()}")
                    results = self.connector.auto_process_emails(callback)
                    
                    if results:
                        print(f"✅ Processados {len(results)} novos emails")
                    
                except Exception as e:
                    print(f"❌ Erro no loop de monitoramento: {e}")
                
                # Aguardar próximo ciclo
                time.sleep(interval)
        
        # Iniciar thread
        self.thread = threading.Thread(target=monitor_loop, daemon=True)
        self.thread.start()
        
        print(f"🚀 Monitoramento iniciado (intervalo: {interval}s)")
        return True
    
    def stop_monitoring(self):
        """Para o monitoramento"""
        self.monitoring = False
        self.connector.disconnect()
        print("🛑 Monitoramento parado")
    
    def get_stats(self):
        """Retorna estatísticas do monitoramento"""
        return {
            'monitoring': self.monitoring,
            'processed_count': len(self.connector.processed_emails),
            'connected': self.connector.connected
        }

# Instância global
email_monitor = EmailMonitor()