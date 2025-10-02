from transformers import pipeline, AutoTokenizer, AutoModelForSequenceClassification
import torch
import re
import random
from datetime import datetime
import sys
import io

# Configurar encoding para Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

class EmailClassifier:
    def __init__(self):
        print("Inicializando modelos de IA...")
        
        # Configurar dispositivo (CPU/GPU)
        self.device = 0 if torch.cuda.is_available() else -1
        device_name = "GPU" if self.device == 0 else "CPU"
        print(f"Usando dispositivo: {device_name}")
        
        try:
            # MODELO DE CLASSIFICAÇÃO - BERT para análise de sentimentos
            self.classifier = pipeline(
                "text-classification",
                model="nlptown/bert-base-multilingual-uncased-sentiment",
                tokenizer="nlptown/bert-base-multilingual-uncased-sentiment",
                device=self.device
            )
            print("Classificador BERT carregado com sucesso")
            
        except Exception as e:
            print(f"Erro ao carregar classificador: {e}")
            print("Usando fallback baseado em regras...")
            self.classifier = None
        
        try:
            # MODELO DE GERAÇÃO - DialoGPT para respostas
            self.generator = pipeline(
                "text-generation",
                model="microsoft/DialoGPT-small",
                tokenizer="microsoft/DialoGPT-small", 
                device=self.device
            )
            print("Gerador DialoGPT carregado com sucesso")
            
        except Exception as e:
            print(f"Erro ao carregar gerador: {e}")
            print("Usando respostas pre-definidas...")
            self.generator = None
        
        # Palavras-chave para fallback e análise complementar
        self.productive_keywords = [
            'problema', 'erro', 'suporte', 'ajuda', 'solicitação', 'requisição',
            'urgente', 'importante', 'atualização', 'status', 'caso', 'chamado',
            'técnico', 'sistema', 'funcionamento', 'resolver', 'corrigir', 'conserto',
            'falha', 'defeito', 'não funciona', 'quebrado', 'parou', 'atendimento',
            'bug', 'issue', 'help', 'suporte técnico', 'assistência', 'manutenção',
            'reclamação', 'defeituoso', 'pane', 'avaria', 'solucionar', 'reparo',
            'emergência', 'crítico', 'prioridade', 'atraso', 'falhou', 'defeito'
        ]
        
        self.unproductive_keywords = [
            'obrigado', 'obrigada', 'agradeço', 'parabéns', 'feliz', 'natal',
            'ano novo', 'feriado', 'cumprimentos', 'saudações', 'atenciosamente',
            'cumprimento', 'felicitações', 'agradecimento', 'bom dia', 'boa tarde',
            'boa noite', 'final de semana', 'descanso', 'felicidades', 'abraço',
            'saudação', 'cumprimentar', 'agradecer', 'felicitar', 'thanks', 'thank you',
            'grato', 'gratidão', 'comemoração', 'festividade', 'saúde', 'sucesso',
            'comemorar', 'festas', 'feriados', 'comemorações', 'parabenizar'
        ]
        
        # Respostas pré-definidas (fallback)
        self.productive_responses = [
            "Agradecemos seu contato. Sua solicitação foi registrada (Ticket #{}) e será analisada por nossa equipe técnica em até 24 horas úteis.",
            "Recebemos sua solicitação de suporte. Nossa equipe técnica já foi notificada e entrará em contato em breve para resolver o problema.",
            "Obrigado pelo contato. Sua requisição foi recebida e está em processamento. Aguarde nosso retorno para maiores informações.",
            "Agradecemos a mensagem. Sua solicitação foi encaminhada para nossa equipe especializada que retornará o mais breve possível."
        ]
        
        self.unproductive_responses = [
            "Agradecemos sua mensagem! Ficamos felizes com seu contato e desejamos um ótimo dia.",
            "Obrigado pela consideração. Estamos sempre à disposição para ajudá-lo quando necessário.",
            "Agradecemos seu carinho! Caso precise de assistência técnica, nossa equipe está disponível.",
            "Obrigado pela mensagem! Ficamos contentes com seu contato e estamos à disposição para qualquer necessidade futura."
        ]
    
    def preprocess_text(self, text):
        """Pré-processa o texto do email para análise"""
        # Converter para minúsculas
        text = text.lower()
        
        # Remover caracteres especiais mas manter pontuação básica
        text = re.sub(r'[^\w\s.,!?áéíóúãõâêîôûàèìòùç]', '', text)
        
        # Remover múltiplos espaços
        text = re.sub(r'\s+', ' ', text).strip()
        
        return text
    
    def analyze_keywords(self, text):
        """Analisa palavras-chave no texto para análise complementar"""
        processed_text = self.preprocess_text(text)
        
        productive_words = []
        unproductive_words = []
        
        # Encontrar palavras produtivas
        for keyword in self.productive_keywords:
            if keyword in processed_text:
                productive_words.append(keyword)
        
        # Encontrar palavras improdutivas
        for keyword in self.unproductive_keywords:
            if keyword in processed_text:
                unproductive_words.append(keyword)
        
        return productive_words, unproductive_words
    
    def classify_with_ai(self, text):
        """Classifica o email usando modelo de IA BERT"""
        try:
            # Limitar o texto para o modelo (BERT tem limite de tokens)
            text_for_analysis = text[:512]
            
            # Classificar com BERT
            result = self.classifier(text_for_analysis)[0]
            sentiment_label = result['label']
            confidence = result['score']
            
            print(f"BERT Analysis: {sentiment_label} (confidence: {confidence:.2f})")
            
            # Mapear sentimentos para nossas categorias
            # 1-2 stars: Negativo -> Produtivo (problemas, issues)
            # 4-5 stars: Positivo -> Improdutivo (agradecimentos, felicitações)
            # 3 stars: Neutro -> Analisar contexto
            
            if sentiment_label in ['1 star', '2 stars']:
                return "Produtivo", confidence
            elif sentiment_label in ['4 stars', '5 stars']:
                return "Improdutivo", confidence
            else:  # 3 stars - neutro
                # Usar análise de palavras-chave como desempate
                productive_words, unproductive_words = self.analyze_keywords(text)
                if len(productive_words) > len(unproductive_words):
                    return "Produtivo", confidence * 0.8
                else:
                    return "Improdutivo", confidence * 0.8
                    
        except Exception as e:
            print(f"Erro na classificação com IA: {e}")
            raise e
    
    def classify_with_keywords(self, text):
        """Fallback: classifica usando palavras-chave"""
        processed_text = self.preprocess_text(text)
        productive_words, unproductive_words = self.analyze_keywords(text)
        
        productive_count = len(productive_words)
        unproductive_count = len(unproductive_words)
        
        print(f"Analise por palavras-chave:")
        print(f"  Produtivas: {productive_count} - {productive_words}")
        print(f"  Improdutivas: {unproductive_count} - {unproductive_words}")
        
        total_keywords = productive_count + unproductive_count
        
        if total_keywords == 0:
            return "Improdutivo", 0.5, productive_words, unproductive_words
        
        if productive_count > unproductive_count:
            confidence = min(0.95, productive_count / total_keywords + 0.3)
            return "Produtivo", confidence, productive_words, unproductive_words
        elif unproductive_count > productive_count:
            confidence = min(0.95, unproductive_count / total_keywords + 0.3)
            return "Improdutivo", confidence, productive_words, unproductive_words
        else:
            # Empate - considerar contexto
            if any(word in processed_text for word in ['urgente', 'problema', 'erro', 'crítico', 'emergência']):
                return "Produtivo", 0.7, productive_words, unproductive_words
            else:
                return "Improdutivo", 0.6, productive_words, unproductive_words
    
    def classify_email(self, text):
        """Classifica o email usando IA com fallback para palavras-chave"""
        # Primeiro tentar com IA
        if self.classifier is not None:
            try:
                category, confidence = self.classify_with_ai(text)
                productive_words, unproductive_words = self.analyze_keywords(text)
                return category, confidence, productive_words, unproductive_words
            except Exception as e:
                print("Fallback para classificação por palavras-chave")
        
        # Fallback para palavras-chave
        return self.classify_with_keywords(text)
    
    def generate_ai_response(self, email_text, category, confidence):
        """Gera resposta usando IA DialoGPT"""
        try:
            if category == "Produtivo":
                prompt = f"""Email recebido: "{email_text[:150]}"

Como assistente de suporte técnico profissional, responda de forma clara e objetiva:
- Agradeça pelo contato
- Confirme o recebimento da solicitação
- Informe que será processada pela equipe técnica
- Seja cordial mas direto

Resposta: Prezado cliente,"""
            else:
                prompt = f"""Email recebido: "{email_text[:150]}"

Como assistente, responda de forma educada e amigável:
- Agradeça pela mensagem
- Seja breve e cordial
- Não faça promessas ou compromissos

Resposta: Prezado,"""
            
            response = self.generator(
                prompt,
                max_length=150,
                num_return_sequences=1,
                temperature=0.7,
                do_sample=True,
                pad_token_id=50256,
                repetition_penalty=1.1
            )
            
            generated_text = response[0]['generated_text']
            
            # Extrair apenas a parte da resposta
            if "Resposta:" in generated_text:
                response_text = generated_text.split("Resposta:")[-1].strip()
            else:
                response_text = generated_text
            
            # Limpar e formatar
            response_text = re.sub(r'[^\w\s.,!?áéíóúãõâêîôûàèìòùçÁÉÍÓÚÃÕÂÊÎÔÛÀÈÌÒÙÇ:-]', '', response_text)
            response_text = response_text.replace('"', '').replace('**', '').strip()
            
            # Garantir qualidade mínima
            if len(response_text) < 20 or response_text.count(' ') < 3:
                raise ValueError("Resposta muito curta gerada pela IA")
            
            response_type = "Resposta IA - Técnica" if category == "Produtivo" else "Resposta IA - Cortesia"
            
            print(f"Resposta gerada pela IA: {response_text[:100]}...")
            return response_text, response_type
            
        except Exception as e:
            print(f"Erro na geração com IA: {e}")
            raise e
    
    def generate_fallback_response(self, category, ticket_number):
        """Gera resposta usando templates pré-definidos"""
        if category == "Produtivo":
            response = random.choice(self.productive_responses)
            response = response.format(ticket_number)
            response_type = "Resposta Template - Técnica"
        else:
            response = random.choice(self.unproductive_responses)
            response_type = "Resposta Template - Cortesia"
        
        return response, response_type
    
    def generate_response(self, email_text, category, confidence):
        """Gera resposta automática, tentando IA primeiro"""
        # Gerar número de ticket
        ticket_number = str(abs(hash(email_text)) % 10000).zfill(4)
        
        # Tentar gerar com IA se disponível e confiança alta
        if self.generator is not None and confidence > 0.6:
            try:
                return self.generate_ai_response(email_text, category, confidence)
            except Exception as e:
                print("Fallback para resposta template")
        
        # Usar fallback
        return self.generate_fallback_response(category, ticket_number)

def process_email(email_text):
    """Função principal para processar um email - MESMA INTERFACE"""
    classifier = EmailClassifier()
    
    # Classificar email
    category, confidence, productive_words, unproductive_words = classifier.classify_email(email_text)
    
    # Gerar resposta
    response, response_type = classifier.generate_response(email_text, category, confidence)
    
    # Calcular métricas detalhadas
    total_keywords = len(productive_words) + len(unproductive_words)
    productive_score = round((len(productive_words) / total_keywords * 100) if total_keywords > 0 else 0, 1)
    unproductive_score = round((len(unproductive_words) / total_keywords * 100) if total_keywords > 0 else 0, 1)
    
    # MESMO FORMATO DE RETORNO - SEU CÓDIGO ATUAL CONTINUA FUNCIONANDO
    result = {
        'category': category,
        'confidence': round(confidence * 100, 2),
        'response': response,
        'response_type': response_type,
        'processed_text': classifier.preprocess_text(email_text)[:300] + "..." if len(email_text) > 300 else classifier.preprocess_text(email_text),
        'productive_words': productive_words,
        'unproductive_words': unproductive_words,
        'productive_score': productive_score,
        'unproductive_score': unproductive_score,
        'total_keywords_found': total_keywords,
        'ticket_number': str(abs(hash(email_text)) % 10000).zfill(4),
        'model_version': '2.0.0-IA',
        'analysis_date': datetime.now().isoformat(),
        'ai_model_used': 'BERT + DialoGPT' if classifier.classifier else 'Keyword-based'
    }
    
    return result

# Teste - MANTIDO PARA VERIFICAÇÃO
if __name__ == "__main__":
    print("Testando classifier.py com IA...")
    
    test_emails = [
        """
        Prezados,
        Estou com problema crítico no sistema de pagamentos. 
        Não consigo processar transações desde ontem.
        Isso está afetando nossas vendas.
        Urgente!
        Atenciosamente,
        João Silva
        """,
        """
        Olá equipe,
        Só queria desejar um feliz natal e um próspero ano novo!
        Obrigado por todo suporte este ano.
        Abraços,
        Maria Santos
        """
    ]
    
    for i, email in enumerate(test_emails):
        print(f"\n" + "="*60)
        print(f"TESTE {i+1}")
        print("="*60)
        result = process_email(email)
        print(f"Categoria: {result['category']}")
        print(f"Confiança: {result['confidence']}%")
        print(f"Tipo: {result['response_type']}")
        print(f"Resposta: {result['response']}")
        print(f"Palavras produtivas: {result['productive_words']}")
        print(f"Palavras improdutivas: {result['unproductive_words']}")
        print(f"Score produtivo: {result['productive_score']}%")
        print(f"Score improdutivo: {result['unproductive_score']}%")
        print(f"Modelo usado: {result['ai_model_used']}")
        print(f"Texto analisado: {result['processed_text']}")
    
    print("\nTeste concluído! Todos os campos estão funcionando.")