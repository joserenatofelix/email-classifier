# Classificador de Emails

Este é um aplicativo da web que classifica emails usando um modelo de aprendizado de máquina. Ele pode classificar o texto do email, bem como conectar-se a uma conta de email para buscar e classificar emails recentes.

## Recursos

- Classificar o texto do email colado na área de texto.
- Carregar arquivos `.txt` ou `.pdf` com o conteúdo do email.
- Conectar-se a uma conta de email via IMAP para buscar e classificar emails recentes.
- Monitorar uma conta de email em busca de novos emails e classificá-los automaticamente.
- Visualizar os resultados da classificação em uma página da web.

## Como executar localmente

Siga estas instruções para executar o aplicativo localmente.

### Pré-requisitos

- Python 3.7+
- `pip` para gerenciamento de pacotes

### 1. Clone o repositório

```bash
git clone https://github.com/joserenatofelix/email-classifier
cd email-classifier
```

### 2. Crie um ambiente virtual

É uma boa prática criar um ambiente virtual para isolar as dependências do projeto.

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS/Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Instale as dependências

Instale todas as dependências listadas no arquivo `requirements.txt`.

```bash
pip install -r requirements.txt
```

### 4. Execute o aplicativo

Execute o aplicativo Flask.

```bash
python app.py
```

O aplicativo estará disponível em `http://localhost:5000`.

## Estrutura do Projeto

```
email-classifier/
├── app.py                # Arquivo principal do Flask
├── classifier.py         # Módulo de classificação de email
├── email_connector.py    # Módulo para conexão de email
├── requirements.txt      # Dependências do Python
├── sessions/             # Diretório para salvar sessões de análise
├── static/               # Arquivos estáticos (CSS, JS)
│   ├── css/
│   └── js/
├── templates/            # Modelos HTML do Flask
│   ├── index.html
│   └── results.html
└── uploads/              # Diretório para uploads de arquivos temporários
```

## Endpoints da API

- `POST /classify`: Classifica o texto do email.
- `POST /email/connect`: Conecta-se a uma conta de email.
- `POST /email/monitor/start`: Inicia o monitoramento de email.
- `POST /email/monitor/stop`: Para o monitoramento de email.
- `GET /email/monitor/status`: Obtém o status do monitoramento de email.
- `GET /email/recent`: Obtém e classifica emails recentes.

## Dependências

- `flask==2.3.3`
- `transformers==4.36.2`
- `torch==2.1.2`
- `sentencepiece==0.1.99`
- `protobuf==3.20.3`
- `python-dotenv==1.0.0`
- `PyPDF2==3.0.1`
- `werkzeug==2.3.7`
- `imaplib2==3.6`
- `email-validator==2.1.0`
