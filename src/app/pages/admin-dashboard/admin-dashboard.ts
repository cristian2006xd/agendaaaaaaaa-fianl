import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx-js-style';

import { Contacto } from '../../core/interfaces/contacto.interface';
import { AuthService } from '../../core/services/auth';
import { ContactosService } from '../../core/services/contactos';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss'
})
export class AdminDashboard implements OnInit {

  searchText = '';
  contactos: Contacto[] = [];
  cargandoContactos = false;

  modalAbierto = false;
  modoEdicion = false;
  contactoEditandoId: number | null = null;

  errorFormulario = '';
  campoConError = '';
  guardando = false;

  toast: { visible: boolean; mensaje: string; tipo: 'exito' | 'error' } = {
    visible: false,
    mensaje: '',
    tipo: 'exito'
  };

  private toastTimer: any;

  tarjetaActivaIndex: number | null = null;

  provinciasEcuador: string[] = [
    'Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi',
    'El Oro', 'Esmeraldas', 'Galápagos', 'Guayas', 'Imbabura', 'Loja',
    'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo', 'Orellana', 'Pastaza',
    'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsáchilas',
    'Sucumbíos', 'Tungurahua', 'Zamora Chinchipe'
  ];

  contactoForm: Contacto = this.nuevoContacto();

  constructor(
    private contactosService: ContactosService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarContactos();
  }

  private refrescarVista(): void {
    setTimeout(() => {
      this.cdr.detectChanges();
    });
  }

  cargarContactos(): void {
    const token = this.authService.getToken();

    if (!token) {
      console.warn('No existe token. Redirigiendo al login.');
      this.authService.logout();
      return;
    }

    this.cargandoContactos = true;

    this.contactosService.listar().subscribe({
      next: (data) => {
        this.contactos = data || [];
        this.cargandoContactos = false;
        this.refrescarVista();
      },
      error: (error) => {
        console.error('ERROR AL CARGAR CONTACTOS:', error);
        this.cargandoContactos = false;
        this.refrescarVista();

        if (error?.status === 401) {
          this.authService.logout();
        }
      }
    });
  }

  get contactosFiltrados(): Contacto[] {
    const texto = this.normalizarTexto(this.searchText).toLowerCase();

    return this.contactos.filter((contacto) => {
      const contenido = `
        ${contacto.nombres || ''}
        ${contacto.apellidos || ''}
        ${contacto.cargo || ''}
        ${contacto.unidad || ''}
        ${contacto.ciudad || ''}
        ${contacto.telefono || ''}
        ${contacto.extension || ''}
        ${contacto.correo || ''}
        ${contacto.direccion_domiciliaria || ''}
        ${contacto.estado || ''}
      `.toLowerCase();

      return contenido.includes(texto);
    });
  }

  get totalContactos(): number {
    return this.contactos.length;
  }

  get contactosActivos(): number {
    return this.contactos.filter(c => c.estado === 'activo').length;
  }

  get ciudadesRegistradas(): number {
    return new Set(
      this.contactos
        .map(c => this.normalizarTexto(c.ciudad))
        .filter(c => c.length > 0)
    ).size;
  }

  get unidadesRegistradas(): number {
    return new Set(
      this.contactos
        .map(c => this.normalizarTexto(c.unidad))
        .filter(u => u.length > 0)
    ).size;
  }

  nuevoContacto(): Contacto {
    return {
      nombres: '',
      apellidos: '',
      cargo: '',
      unidad: '',
      ciudad: '',
      telefono: '',
      extension: '',
      correo: '',
      direccion_domiciliaria: '',
      estado: 'activo',
      observacion: ''
    };
  }

  agregar(): void {
    this.modalAbierto = true;
    this.modoEdicion = false;
    this.contactoEditandoId = null;
    this.errorFormulario = '';
    this.campoConError = '';
    this.guardando = false;
    this.contactoForm = this.nuevoContacto();
  }

  editar(contacto: Contacto): void {
    this.modalAbierto = true;
    this.modoEdicion = true;
    this.contactoEditandoId = contacto.id || null;
    this.errorFormulario = '';
    this.campoConError = '';
    this.guardando = false;

    this.contactoForm = {
      ...contacto,
      extension: contacto.extension || '',
      correo: contacto.correo || '',
      direccion_domiciliaria: contacto.direccion_domiciliaria || '',
      observacion: contacto.observacion || ''
    };
  }

  cerrarModal(): void {
    this.modalAbierto = false;
    this.modoEdicion = false;
    this.contactoEditandoId = null;
    this.errorFormulario = '';
    this.campoConError = '';
    this.guardando = false;
    this.contactoForm = this.nuevoContacto();
    this.refrescarVista();
  }

  guardarContacto(): void {
    this.errorFormulario = '';
    this.campoConError = '';
    this.limpiarFormulario();

    const validacion = this.validarFormulario();

    if (!validacion.ok) {
      this.errorFormulario = validacion.mensaje;
      this.campoConError = validacion.campo;
      return;
    }

    this.guardando = true;

    if (this.modoEdicion && this.contactoEditandoId) {
      this.contactosService.actualizar(this.contactoEditandoId, this.contactoForm).subscribe({
        next: () => {
          this.cerrarModal();
          this.cargarContactos();
          this.mostrarToast('Contacto actualizado correctamente.');
        },
        error: (error) => {
          console.error('ERROR AL ACTUALIZAR CONTACTO:', error);

          this.errorFormulario =
            error?.error?.message ||
            error?.error?.mensaje ||
            `Error ${error?.status}: No se pudo actualizar el contacto.`;

          this.guardando = false;
          this.refrescarVista();
        }
      });

      return;
    }

    this.contactosService.crear(this.contactoForm).subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarContactos();
        this.mostrarToast('Contacto registrado correctamente.');
      },
      error: (error) => {
        console.error('ERROR AL CREAR CONTACTO:', error);

        this.errorFormulario =
          error?.error?.message ||
          error?.error?.mensaje ||
          `Error ${error?.status || ''}: No se pudo guardar el contacto.`;

        this.campoConError = '';
        this.guardando = false;
        this.refrescarVista();
      }
    });
  }

  eliminar(contacto: Contacto): void {
    if (!contacto.id) return;

    const confirmar = confirm(
      `¿Eliminar a ${contacto.nombres} ${contacto.apellidos}?`
    );

    if (!confirmar) return;

    this.contactos = this.contactos.filter(c => c.id !== contacto.id);

    this.contactosService.eliminar(contacto.id).subscribe({
      next: () => {
        this.tarjetaActivaIndex = null;
        this.mostrarToast('Contacto eliminado correctamente.');
      },
      error: (error) => {
        console.error('ERROR AL ELIMINAR CONTACTO:', error);
        this.cargarContactos();
        this.mostrarToast('No se pudo eliminar el contacto.', 'error');
      }
    });
  }

  soloLetrasInput(campo: 'nombres' | 'apellidos'): void {
    const valor = this.contactoForm[campo] || '';

    this.contactoForm[campo] = valor
      .replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '')
      .replace(/\s+/g, ' ');
  }

  telefonoInput(): void {
    this.contactoForm.telefono = (this.contactoForm.telefono || '')
      .replace(/\D/g, '')
      .slice(0, 10);
  }

  bloquearNoNumeros(event: KeyboardEvent): void {
    const teclasPermitidas = [
      'Backspace',
      'Delete',
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End'
    ];

    if (teclasPermitidas.includes(event.key)) return;

    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      return;
    }

    if ((this.contactoForm.telefono || '').length >= 10) {
      event.preventDefault();
    }
  }

  extensionInput(): void {
    this.contactoForm.extension = (this.contactoForm.extension || '')
      .replace(/\D/g, '')
      .slice(0, 5);
  }

  bloquearExtension(event: KeyboardEvent): void {
    const teclasPermitidas = [
      'Backspace',
      'Delete',
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End'
    ];

    if (teclasPermitidas.includes(event.key)) return;

    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      return;
    }

    if ((this.contactoForm.extension || '').length >= 5) {
      event.preventDefault();
    }
  }

  correoInput(): void {
    this.contactoForm.correo = (this.contactoForm.correo || '')
      .trim()
      .toLowerCase()
      .replace(/\s/g, '');
  }

  bloquearEspaciosCorreo(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault();
    }
  }

  limpiarFormulario(): void {
    this.contactoForm.nombres = this.normalizarTexto(this.contactoForm.nombres);
    this.contactoForm.apellidos = this.normalizarTexto(this.contactoForm.apellidos);
    this.contactoForm.cargo = this.normalizarTexto(this.contactoForm.cargo);
    this.contactoForm.unidad = this.normalizarTexto(this.contactoForm.unidad);
    this.contactoForm.ciudad = this.normalizarTexto(this.contactoForm.ciudad);

    this.contactoForm.telefono = (this.contactoForm.telefono || '')
      .replace(/\D/g, '')
      .slice(0, 10);

    this.contactoForm.extension = (this.contactoForm.extension || '')
      .replace(/\D/g, '')
      .slice(0, 5);

    this.contactoForm.correo = (this.contactoForm.correo || '')
      .trim()
      .toLowerCase()
      .replace(/\s/g, '');

    this.contactoForm.direccion_domiciliaria =
      this.normalizarTexto(this.contactoForm.direccion_domiciliaria);

    this.contactoForm.observacion = (this.contactoForm.observacion || '').trim();

    if (!this.contactoForm.estado) {
      this.contactoForm.estado = 'activo';
    }
  }

  normalizarTexto(valor: string | undefined | null): string {
    return (valor || '').trim().replace(/\s+/g, ' ');
  }

  validarFormulario(): { ok: boolean; campo: string; mensaje: string } {
    const err = (campo: string, mensaje: string) => ({
      ok: false,
      campo,
      mensaje
    });

    const nombres = this.contactoForm.nombres?.trim() || '';
    const apellidos = this.contactoForm.apellidos?.trim() || '';
    const cargo = this.contactoForm.cargo?.trim() || '';
    const unidad = this.contactoForm.unidad?.trim() || '';
    const ciudad = this.contactoForm.ciudad || '';
    const telefono = this.contactoForm.telefono || '';
    const extension = this.contactoForm.extension || '';
    const correo = this.contactoForm.correo?.trim() || '';
    const estado = this.contactoForm.estado;

    if (!nombres) return err('nombres', 'Ingrese los nombres.');
    if (nombres.length < 2) return err('nombres', 'Los nombres deben tener mínimo 2 caracteres.');
    if (!this.soloLetras(nombres)) return err('nombres', 'Los nombres solo pueden contener letras y espacios.');

    if (!apellidos) return err('apellidos', 'Ingrese los apellidos.');
    if (apellidos.length < 2) return err('apellidos', 'Los apellidos deben tener mínimo 2 caracteres.');
    if (!this.soloLetras(apellidos)) return err('apellidos', 'Los apellidos solo pueden contener letras y espacios.');

    if (!cargo) return err('cargo', 'Ingrese el cargo del funcionario.');
    if (cargo.length < 3) return err('cargo', 'El cargo debe tener mínimo 3 caracteres.');

    if (!unidad) return err('unidad', 'Ingrese la unidad administrativa.');
    if (unidad.length < 3) return err('unidad', 'La unidad debe tener mínimo 3 caracteres.');

    if (!ciudad) return err('ciudad', 'Seleccione una provincia.');

    if (!telefono) return err('telefono', 'Ingrese el número de teléfono.');
    if (!/^\d{10}$/.test(telefono)) return err('telefono', 'El teléfono debe tener exactamente 10 dígitos.');

    if (extension && !/^\d+$/.test(extension)) {
      return err('extension', 'La extensión solo puede contener números.');
    }

    if (extension && extension.length > 5) {
      return err('extension', 'La extensión puede tener máximo 5 dígitos.');
    }

    if (
      correo &&
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(correo)
    ) {
      return err('correo', 'Ingrese un correo electrónico válido.');
    }

    if (estado !== 'activo' && estado !== 'inactivo') {
      return err('estado', 'Seleccione un estado válido.');
    }

    if (this.existeDuplicado()) {
      const campo = correo ? 'correo' : 'telefono';

      return err(
        campo,
        'Ya existe un contacto con ese ' + (correo ? 'correo' : 'teléfono') + '.'
      );
    }

    return {
      ok: true,
      campo: '',
      mensaje: ''
    };
  }

  soloLetras(valor: string): boolean {
    return /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/.test(valor);
  }

  existeDuplicado(): boolean {
    const correo = (this.contactoForm.correo || '').toLowerCase();
    const telefono = this.contactoForm.telefono;

    return this.contactos.some(contacto => {
      if (
        this.modoEdicion &&
        contacto.id === this.contactoEditandoId
      ) {
        return false;
      }

      const mismoCorreo =
        correo &&
        (contacto.correo || '').toLowerCase() === correo;

      const mismoTelefono =
        contacto.telefono === telefono;

      return !!mismoCorreo || mismoTelefono;
    });
  }

  exportarExcel(): void {
    const COLS = [
      '#',
      'Funcionario',
      'Cargo',
      'Unidad',
      'Provincia',
      'Teléfono',
      'Correo',
      'Dirección',
      'Estado'
    ];

    const filas: (string | number)[][] = this.contactosFiltrados.map((c, i) => [
      i + 1,
      `${c.nombres || ''} ${c.apellidos || ''}`.trim(),
      c.cargo || '',
      c.unidad || '',
      c.ciudad || '',
      c.extension ? `${c.telefono}  Ext. ${c.extension}` : (c.telefono || ''),
      c.correo || '-',
      c.direccion_domiciliaria || '-',
      c.estado === 'activo' ? 'Activo' : 'Inactivo'
    ]);

    const anchos = COLS.map((header, ci) => {
      const maxData = filas.reduce(
        (mx, fila) => Math.max(mx, String(fila[ci] ?? '').length),
        0
      );

      return {
        wch: Math.min(Math.max(header.length, maxData) + 4, 52)
      };
    });

    const BORDER_THIN = (rgb: string) => ({
      style: 'thin',
      color: { rgb }
    });

    const BORDER_MED = (rgb: string) => ({
      style: 'medium',
      color: { rgb }
    });

    const headerStyle = {
      fill: { fgColor: { rgb: '004B86' } },
      font: { bold: true, sz: 12, color: { rgb: 'FFFFFF' } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: {
        top: BORDER_MED('002D5E'),
        bottom: BORDER_MED('002D5E'),
        left: BORDER_THIN('002D5E'),
        right: BORDER_THIN('002D5E')
      }
    };

    const cellBase = (bg: string) => ({
      fill: { fgColor: { rgb: bg } },
      font: { sz: 11, color: { rgb: '1E3A5F' } },
      alignment: { vertical: 'center' },
      border: {
        top: BORDER_THIN('CBD5E1'),
        bottom: BORDER_THIN('CBD5E1'),
        left: BORDER_THIN('CBD5E1'),
        right: BORDER_THIN('CBD5E1')
      }
    });

    const ws: any = {};

    COLS.forEach((h, c) => {
      ws[XLSX.utils.encode_cell({ r: 0, c })] = {
        v: h,
        t: 's',
        s: headerStyle
      };
    });

    filas.forEach((fila, r) => {
      const bg = r % 2 === 0 ? 'EBF4FF' : 'FFFFFF';

      fila.forEach((val, c) => {
        let s: any = cellBase(bg);

        if (c === 0) {
          s = {
            ...s,
            font: {
              ...s.font,
              bold: true,
              color: { rgb: '004B86' }
            },
            alignment: {
              horizontal: 'center',
              vertical: 'center'
            }
          };
        }

        if (c === COLS.length - 1) {
          const activo = val === 'Activo';

          s = {
            ...s,
            fill: {
              fgColor: {
                rgb: activo ? 'DCFCE7' : 'FEE2E2'
              }
            },
            font: {
              sz: 11,
              bold: true,
              color: {
                rgb: activo ? '15803D' : '9F1239'
              }
            },
            alignment: {
              horizontal: 'center',
              vertical: 'center'
            }
          };
        }

        ws[XLSX.utils.encode_cell({ r: r + 1, c })] = {
          v: val,
          t: typeof val === 'number' ? 'n' : 's',
          s
        };
      });
    });

    ws['!ref'] = XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: filas.length, c: COLS.length - 1 }
    });

    ws['!cols'] = anchos;

    ws['!rows'] = [
      { hpt: 28 },
      ...filas.map(() => ({ hpt: 22 }))
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contactos INAMHI');

    const fecha = new Date()
      .toLocaleDateString('es-EC')
      .replace(/\//g, '-');

    XLSX.writeFile(
      wb,
      `contactos_inamhi_${fecha}.xlsx`
    );
  }

  mostrarToast(
    mensaje: string,
    tipo: 'exito' | 'error' = 'exito'
  ): void {
    clearTimeout(this.toastTimer);

    this.toast = {
      visible: true,
      mensaje,
      tipo
    };

    this.refrescarVista();

    this.toastTimer = setTimeout(() => {
      this.toast.visible = false;
      this.refrescarVista();
    }, 3500);
  }

  logout(): void {
    this.authService.logout();
  }

} 