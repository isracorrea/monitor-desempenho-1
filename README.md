# Monitor de Recursos do Computador (Python)

Este projeto é uma ferramenta de diagnóstico e monitoramento de sistema desenvolvida em Python, utilizando a biblioteca `psutil`. Ela permite observar como o sistema operacional gerencia recursos como processador, memória, processos, armazenamento e energia.

## Funcionalidades Implementadas

### Requisitos Mínimos (Obrigatórios)
- **Processador**: Quantidade de núcleos lógicos e físicos, e percentual de uso atual.
- **Memória**: Memória total, em uso, disponível e percentual de uso.
- **Processos**: Lista de processos em execução (PID e Nome) e consulta detalhada por PID (status, memória, CPU, tempo de execução).
- **Energia**: Nível de bateria e status de conexão à energia (com tratamento para máquinas sem bateria).

### Desafio Extra (Implementado)
- **Monitoramento de Disco**: Detalhamento de partições e uso.
- **Informações de Rede**: Estatísticas de bytes enviados e recebidos.
- **Uptime do Sistema**: Tempo total de atividade desde o boot.
- **Ranking de Processos**: Opção de listar os processos mais pesados por CPU ou Memória.
- **Exportação de Relatórios**: Exporta o estado atual do sistema para um arquivo `.json`.
- **Modo Auto-Refresh**: Atualização automática em intervalos regulares (tempo real).
- **Interface Interativa**: Menu expandido com novas opções de monitoramento.

## Como Executar

### Pré-requisitos
- Python 3.x instalado.
- Biblioteca `psutil`.

### Instalação das Dependências
No terminal, execute:
```bash
pip install psutil
```

### Execução do Programa
Navegue até a pasta do projeto e execute:
```bash
python monitor.py
```

## Estrutura do Código
O código está organizado em funções modulares:
- `format_bytes()`: Utilitário para formatação de tamanhos.
- `get_cpu_info()`: Coleta dados do processador.
- `get_memory_info()`: Coleta dados da memória RAM.
- `get_energy_info()`: Coleta dados da bateria.
- `list_processes()`: Itera sobre os processos usando `process_iter()`.
- `get_process_details(pid)`: Busca informações específicas de um PID.
- `get_system_extras()`: Coleta dados de disco, rede e boot.
- `main_menu()`: Loop principal da interface de usuário.
