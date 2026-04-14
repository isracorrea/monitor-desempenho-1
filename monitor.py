import psutil
import os
import time
import datetime
from datetime import datetime as dt
import sys
import json

def format_bytes(n):
    """Converte bytes para um formato legível (KB, MB, GB, etc.)"""
    symbols = ('K', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y')
    prefix = {}
    for i, s in enumerate(symbols):
        prefix[s] = 1 << (i + 1) * 10
    for s in reversed(symbols):
        if n >= prefix[s]:
            value = float(n) / prefix[s]
            return f"{value:.2f} {s}B"
    return f"{n} B"

def clear_screen():
    """Limpa o terminal dependendo do sistema operacional"""
    os.system('cls' if os.name == 'nt' else 'clear')

def get_uptime():
    """Calcula o uptime do sistema"""
    boot_time = psutil.boot_time()
    uptime_seconds = time.time() - boot_time
    return str(datetime.timedelta(seconds=int(uptime_seconds)))

def get_cpu_info():
    """Coleta informações do Processador"""
    print("\n--- [1] PROCESSADOR ---")
    try:
        logical_cores = psutil.cpu_count(logical=True)
        physical_cores = psutil.cpu_count(logical=False)
        cpu_usage = psutil.cpu_percent(interval=0.5)
        
        print(f"Núcleos Lógicos: {logical_cores}")
        print(f"Núcleos Físicos: {physical_cores if physical_cores else 'N/A'}")
        print(f"Uso atual da CPU: {cpu_usage}%")
        
        freq = psutil.cpu_freq()
        if freq:
            print(f"Frequência Atual: {freq.current:.2f}MHz")
    except Exception as e:
        print(f"Erro ao coletar informações da CPU: {e}")

def get_memory_info():
    """Coleta informações da Memória"""
    print("\n--- [2] MEMÓRIA ---")
    try:
        mem = psutil.virtual_memory()
        print(f"Total: {format_bytes(mem.total)}")
        print(f"Em uso: {format_bytes(mem.used)} ({mem.percent}%)")
        print(f"Disponível: {format_bytes(mem.available)}")
        
        swap = psutil.swap_memory()
        print(f"Swap Total: {format_bytes(swap.total)} (Uso: {swap.percent}%)")
    except Exception as e:
        print(f"Erro ao coletar informações da memória: {e}")

def get_energy_info():
    """Coleta informações de Energia/Bateria"""
    print("\n--- [4] ENERGIA ---")
    try:
        battery = psutil.sensors_battery()
        if battery:
            plugged = "Conectado" if battery.power_plugged else "Desconectado"
            print(f"Bateria: {battery.percent}% | Status: {plugged}")
        else:
            print("Bateria: N/A (Fonte AC)")
    except Exception as e:
        print(f"Erro ao coletar informações de energia: {e}")

def list_processes(limit=10, sort_by='memory'):
    """Lista e rankeia os processos em execução"""
    print(f"\n--- [3] RANKING DE PROCESSOS (Top {limit} por {sort_by}) ---")
    print(f"{'PID':<8} | {'NOME':<25} | {'CPU %':<8} | {'MEMÓRIA':<10}")
    print("-" * 60)
    
    processes = []
    # Usando process_iter para eficiência
    for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_info']):
        try:
            # Forçar atualização do cpu_percent
            proc.info['cpu_percent'] = proc.cpu_percent()
            processes.append(proc.info)
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            pass
    
    if sort_by == 'cpu':
        processes.sort(key=lambda x: x['cpu_percent'], reverse=True)
    else:
        processes.sort(key=lambda x: x['memory_info'].rss if x['memory_info'] else 0, reverse=True)
    
    for proc in processes[:limit]:
        pid = proc['pid']
        name = proc['name'][:25]
        cpu = proc['cpu_percent']
        mem = format_bytes(proc['memory_info'].rss) if proc['memory_info'] else "N/A"
        print(f"{pid:<8} | {name:<25} | {cpu:<8.1f} | {mem:<10}")

def get_process_details(pid):
    """Exibe detalhes de um processo específico"""
    try:
        p = psutil.Process(pid)
        with p.oneshot():
            name = p.name()
            status = p.status()
            create_time = dt.fromtimestamp(p.create_time()).strftime("%Y-%m-%d %H:%M:%S")
            cpu_usage = p.cpu_percent(interval=0.1)
            mem_info = p.memory_info()
            
            print(f"\n--- DETALHES DO PROCESSO {pid} ---")
            print(f"Nome: {name}")
            print(f"Status: {status}")
            print(f"Iniciado em: {create_time}")
            print(f"Uso de CPU: {cpu_usage}%")
            print(f"Uso de Memória (RSS): {format_bytes(mem_info.rss)}")
            print(f"Uso de Memória (VMS): {format_bytes(mem_info.vms)}")
            
            try:
                print(f"Usuário: {p.username()}")
                print(f"Caminho: {p.exe()}")
            except:
                pass
    except psutil.NoSuchProcess:
        print(f"\nErro: O processo com PID {pid} não existe.")
    except psutil.AccessDenied:
        print(f"\nErro: Acesso negado ao processo {pid}.")
    except Exception as e:
        print(f"\nErro inesperado: {e}")

def get_system_extras():
    """Monitoramento de Disco, Rede e Uptime"""
    print("\n--- [5] DISCO, REDE E UPTIME ---")
    try:
        print(f"Uptime do Sistema: {get_uptime()}")
        
        print("\nUso de Disco:")
        for part in psutil.disk_partitions():
            if os.name == 'nt' and ('cdrom' in part.opts or part.fstype == ''): continue
            try:
                usage = psutil.disk_usage(part.mountpoint)
                print(f"  - {part.mountpoint} ({part.fstype}): {usage.percent}% usado de {format_bytes(usage.total)}")
            except PermissionError: continue
            
        net_io = psutil.net_io_counters()
        print(f"\nRede: Enviados: {format_bytes(net_io.bytes_sent)} | Recebidos: {format_bytes(net_io.bytes_recv)}")
    except Exception as e:
        print(f"Erro ao coletar extras: {e}")

def export_report():
    """Exporta os dados atuais para um arquivo JSON"""
    try:
        data = {
            "timestamp": dt.now().strftime("%Y-%m-%d %H:%M:%S"),
            "uptime": get_uptime(),
            "cpu": {
                "usage_percent": psutil.cpu_percent(),
                "cores_logical": psutil.cpu_count(),
                "cores_physical": psutil.cpu_count(logical=False)
            },
            "memory": {
                "total": psutil.virtual_memory().total,
                "used": psutil.virtual_memory().used,
                "percent": psutil.virtual_memory().percent
            },
            "disk": [
                {"mount": p.mountpoint, "total": psutil.disk_usage(p.mountpoint).total, "percent": psutil.disk_usage(p.mountpoint).percent}
                for p in psutil.disk_partitions() if p.fstype != ''
            ]
        }
        filename = f"relatorio_{dt.now().strftime('%Y%m%d_%H%M%S')}.json"
        with open(filename, 'w') as f:
            json.dump(data, f, indent=4)
        print(f"\nRelatório exportado com sucesso: {filename}")
    except Exception as e:
        print(f"Erro ao exportar relatório: {e}")

def auto_refresh_mode(interval=2):
    """Modo de atualização automática"""
    try:
        while True:
            clear_screen()
            print(f"MODO AUTO-REFRESH (Intervalo: {interval}s) - Pressione Ctrl+C para sair")
            print("="*60)
            get_cpu_info()
            get_memory_info()
            get_system_extras()
            list_processes(5, sort_by='cpu')
            time.sleep(interval)
    except KeyboardInterrupt:
        print("\nSaindo do modo auto-refresh...")
        time.sleep(1)

def main_menu():
    while True:
        clear_screen()
        print("="*50)
        print(" MONITOR DE SISTEMA - DESAFIO EXTRA ")
        print("="*50)
        print(f"Uptime: {get_uptime()}")
        
        get_cpu_info()
        get_memory_info()
        get_energy_info()
        
        print("\n" + "="*50)
        print("OPÇÕES:")
        print("1. Ranking de Processos (por Memória)")
        print("2. Ranking de Processos (por CPU)")
        print("3. Detalhes de um Processo (PID)")
        print("4. Monitoramento Completo (Disco/Rede)")
        print("5. Modo Auto-Refresh (Tempo Real)")
        print("6. Exportar Relatório (JSON)")
        print("7. Sair")
        
        choice = input("\nEscolha uma opção: ")
        
        if choice == '1':
            list_processes(15, 'memory')
            input("\nPressione Enter para voltar...")
        elif choice == '2':
            list_processes(15, 'cpu')
            input("\nPressione Enter para voltar...")
        elif choice == '3':
            try:
                pid = int(input("Digite o PID: "))
                get_process_details(pid)
                input("\nPressione Enter para voltar...")
            except: pass
        elif choice == '4':
            get_system_extras()
            input("\nPressione Enter para voltar...")
        elif choice == '5':
            auto_refresh_mode()
        elif choice == '6':
            export_report()
            input("\nPressione Enter para voltar...")
        elif choice == '7':
            break
        else:
            print("Opção inválida.")
            time.sleep(1)

if __name__ == "__main__":
    try:
        main_menu()
    except KeyboardInterrupt:
        print("\nEncerrado.")
        sys.exit(0)
