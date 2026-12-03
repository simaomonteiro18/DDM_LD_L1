iShopping
=========

Protótipo de aplicação móvel de gestão de compras domésticas.
Laboratório de Desenvolvimento II, CTeSP em Desenvolvimento para Dispositivos Móveis, ISTEC, 2026/2027.

Grupo 1, Turma L
- Simão Monteiro (2025417)
- Iryna Ungurian (2025475)
- Gonçalo Dias (2025185)

Repositório: https://github.com/simaomonteiro18/DDM_LD_L1
As instruções completas, com os comandos para PowerShell e cmd, estão no README.md do repositório.
A documentação dos endpoints da API está em docs/api.md.


1. CONTEÚDO DO ZIP
------------------
backend/            API em Java com Spring Boot
mobile/             app móvel em React Native com Expo
db/schema.sql       esquema da base de dados
db/seed.sql         dados de exemplo (6 tipos de artigo e 40 artigos com imagem)
docs/api.md         documentação da API
docker-compose.yml  contentor do PostgreSQL
.env.example        modelo do ficheiro de configuração
Relatório de Acompanhamento do Projeto e Manual de Utilização


2. PRÉ-REQUISITOS
-----------------
- Java JDK 25 (Temurin)
- Docker Desktop (com Docker Compose), aberto sempre que se usa o projeto
- Node.js com npm
- App Expo Go no telemóvel (compatível com o Expo SDK 58)
- O telemóvel e o PC na mesma rede Wi-Fi


3. CONFIGURAÇÃO
---------------
Na raiz do projeto, copiar o modelo de configuração:

    cp .env.example .env

Abrir o .env e preencher:
- POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD: base de dados
- DB_PORT: porta do PostgreSQL no PC (5432 por omissão; usar outra, por exemplo 5433, se estiver ocupada)
- JWT_SECRET: texto aleatório com pelo menos 32 caracteres
- JWT_EXPIRACAO_HORAS: validade do login em horas (8 por omissão)
- ADMIN_USERNAME, ADMIN_NOME, ADMIN_PASSWORD: primeiro utilizador, criado automaticamente pelo backend (ADMIN_NOME sem acentos)


4. BASE DE DADOS
----------------
Com o Docker Desktop aberto, na raiz do projeto:

    docker compose up -d

Na primeira vez são criadas as tabelas (db/schema.sql) e os dados de exemplo (db/seed.sql).
Para apagar tudo e recriar a base de dados do zero:

    docker compose down -v
    docker compose up -d


5. BACKEND
----------
Com a base de dados a correr, na pasta backend:

    cd backend
    ./mvnw spring-boot:run

(Em PowerShell: .\mvnw spring-boot:run. Se o java -version não mostrar a versão 25, definir o JAVA_HOME com a pasta do JDK 25; ver README.md.)

A API fica em http://localhost:8080/api.
Para confirmar que está a funcionar: http://localhost:8080/actuator/health deve responder {"status":"UP"}.
No primeiro arranque é criado o utilizador definido em ADMIN_USERNAME e ADMIN_PASSWORD.

Testes automáticos (não precisam da base de dados):

    ./mvnw clean test


6. APP MÓVEL
------------
Descobrir o IP do PC na rede (ipconfig, Endereço IPv4, por exemplo 192.168.1.50).

Na pasta mobile:

    cd mobile
    npm install
    npx expo start

Ler o código QR com a app Expo Go (Android) ou com a câmara (iPhone).

No ecrã de login, tocar em "Configurar servidor", escrever o endereço do PC com a porta 8080 e sem /api
(por exemplo http://192.168.1.50:8080), usar "Testar ligação" e "Guardar".
Em alternativa, copiar mobile/.env.example para mobile/.env.local e preencher EXPO_PUBLIC_API_URL com esse endereço.

Entrar com o ADMIN_USERNAME e a ADMIN_PASSWORD do .env.


7. PROBLEMAS FREQUENTES
-----------------------
- "Connection to localhost:5432 refused" no backend: o Docker Desktop não está aberto ou o contentor não está a correr (docker compose ps).
- A porta 5432 já está ocupada: mudar DB_PORT no .env (por exemplo 5433) e voltar a correr docker compose up -d.
- A app não liga ao servidor: confirmar o IP do PC e a porta 8080, a mesma rede Wi-Fi, e que a firewall do Windows permite a porta 8080.
  Teste: abrir http://IP-DO-PC:8080/actuator/health no browser do telemóvel.
- As imagens dos artigos não mudam depois de as alterar: limpar a cache da app Expo Go nas definições do telemóvel.


8. FUNCIONALIDADES EXTRA
------------------------
- Imagens dos artigos: cada artigo pode ter uma imagem (URL externo ou imagem servida pelo próprio backend), mostrada na lista de artigos e no modo Compra. Os 40 artigos de exemplo já vêm com imagem.
- Repetir compra: numa compra fechada, o botão "Repetir compra" cria uma compra nova, aberta, com os mesmos artigos. A compra fechada não é alterada.
- Outras: configuração e teste do endereço do servidor dentro da app; nas sugestões, botões para criar o orçamento do mês seguinte e uma compra a partir da lista sugerida; partilha do CSV exportado diretamente a partir do telemóvel.


9. CRÉDITOS
-----------
Imagens dos artigos: Freepik (freepik.com) e outras fontes na internet, usadas apenas para fins académicos.
