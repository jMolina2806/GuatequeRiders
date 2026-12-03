import { useLocation } from 'react-router-dom'
import './LegalInfoPage.css'

type LegalBlock = {
  title: string
  paragraphs?: string[]
  items?: string[]
}

type LegalSection = {
  eyebrow: string
  title: string
  intro: string
  version: string
  requiresDefinition?: boolean
  blocks: LegalBlock[]
}

const LEGAL_RESPONSIBLE =
  import.meta.env.VITE_LEGAL_RESPONSIBLE?.trim() || '[PENDIENTE DE DEFINIR]'

const LEGAL_CONTACT_EMAIL =
  import.meta.env.VITE_LEGAL_CONTACT_EMAIL?.trim() || '[PENDIENTE DE DEFINIR]'

const LEGAL_CONTACT_ADDRESS =
  import.meta.env.VITE_LEGAL_CONTACT_ADDRESS?.trim() || '[PENDIENTE DE DEFINIR]'

const MERCH_SELLER =
  import.meta.env.VITE_MERCH_SELLER?.trim() || '[PENDIENTE DE DOCUMENTAR PARA LA CAMPAÑA FINALIZADA]'

const LEGAL_NIF = import.meta.env.VITE_LEGAL_NIF?.trim() || '[PENDIENTE DE DEFINIR]'
const LEGAL_REGISTRY = import.meta.env.VITE_LEGAL_REGISTRY?.trim() || '[PENDIENTE DE DEFINIR]'

const LEGAL_DETAILS_COMPLETE =
  !LEGAL_RESPONSIBLE.startsWith('[PENDIENTE')
  && !LEGAL_CONTACT_EMAIL.startsWith('[PENDIENTE')
  && !LEGAL_CONTACT_ADDRESS.startsWith('[PENDIENTE')
  && !LEGAL_NIF.startsWith('[PENDIENTE')
  && !LEGAL_REGISTRY.startsWith('[PENDIENTE')

const DEFINITION_NOTICE =
  'Antes de recoger datos personales deben configurarse los datos reales de la persona o entidad responsable de la plataforma y del tratamiento de datos.'

const SECTIONS: Record<string, LegalSection> = {
  '/legal': {
    eyebrow: 'Información del sitio',
    title: 'Aviso legal',
    intro:
      'Información general sobre Guateque Riders, el uso de la plataforma y las condiciones de acceso.',
    version: '03/12/2026',
    requiresDefinition: true,
    blocks: [
      {
        title: '1. Sobre Guateque Riders',
        paragraphs: [
          'Guateque Riders es una comunidad motera y esta plataforma se ha creado para facilitar la organización de rutas, eventos, actividades de circuito, colaboradores, comunidad y merchandising.',
          'La plataforma está destinada a la gestión de una asociación motera sin ánimo de lucro. Su titularidad corresponde al responsable identificado a continuación; la condición de asociación constituida no se presume mientras falten los datos oficiales.',
        ],
        items: [
          `Responsable de la plataforma: ${LEGAL_RESPONSIBLE}`,
          `Email general de contacto: ${LEGAL_CONTACT_EMAIL}`,
          `Dirección de contacto: ${LEGAL_CONTACT_ADDRESS}`,
          `NIF de la asociación: ${LEGAL_NIF}`,
          `Situación registral: ${LEGAL_REGISTRY}`,
        ],
      },
      {
        title: '2. Objeto',
        paragraphs: [
          'La plataforma permite consultar y gestionar rutas, eventos, actividades de circuito, colaboradores y campañas de merchandising.',
          'Determinadas funciones requieren una cuenta de usuario. Las funciones de administración están reservadas a las personas autorizadas por la comunidad.',
        ],
      },
      {
        title: '3. Uso de la plataforma',
        items: [
          'La persona usuaria debe facilitar información veraz y mantener la confidencialidad de sus credenciales.',
          'No está permitido utilizar la plataforma para actividades ilícitas, fraudulentas, abusivas o que perjudiquen a otras personas o a la comunidad.',
          'El acceso podrá limitarse o suspenderse cuando sea necesario para proteger la seguridad, el funcionamiento de la plataforma o a sus usuarios.',
        ],
      },
      {
        title: '4. Contenidos y propiedad intelectual',
        paragraphs: [
          'Los textos, diseños, marcas, logotipos, fotografías y demás contenidos estarán sujetos a los derechos de sus respectivos titulares. Su disponibilidad en la plataforma no implica una cesión de derechos salvo indicación expresa.',
          'Quien aporte contenidos a la plataforma, como fotografías de rutas, debe disponer de los derechos o autorizaciones necesarios para su publicación.',
        ],
      },
      {
        title: '5. Enlaces y servicios externos',
        paragraphs: [
          'La plataforma puede enlazar con servicios externos como Instagram, WhatsApp o proveedores de pago. Cada servicio externo se rige por sus propias condiciones y políticas.',
        ],
      },
      {
        title: '6. Disponibilidad y seguridad',
        paragraphs: [
          'Se aplican medidas técnicas razonables para mantener la seguridad y disponibilidad del servicio. No puede garantizarse una disponibilidad ininterrumpida ni la ausencia absoluta de incidencias técnicas.',
        ],
      },
      {
        title: '7. Actividad económica futura',
        paragraphs: [
          'Si en el futuro la plataforma desarrolla una actividad económica real, por ejemplo mediante venta de Merch con pagos LIVE, este aviso deberá revisarse y completarse con la identificación y demás información legal que corresponda a la persona o entidad que preste ese servicio.',
        ],
      },
    ],
  },
  '/privacy': {
    eyebrow: 'Protección de datos',
    title: 'Política de privacidad',
    intro:
      'Esta política explica qué datos trata la plataforma de Guateque Riders, para qué se utilizan y qué derechos tienes.',
    version: '03/12/2026 · revisión 3',
    requiresDefinition: true,
    blocks: [
      {
        title: '1. Responsable del tratamiento',
        paragraphs: [
          'El responsable indicado determina los fines y medios del tratamiento. Antes de recoger datos, incluso durante la preapertura privada, debe identificarse al responsable efectivo. La futura asociación asumirá esta función cuando corresponda.',
        ],
        items: [
          `Responsable del tratamiento: ${LEGAL_RESPONSIBLE}`,
          `Email para privacidad y ejercicio de derechos: ${LEGAL_CONTACT_EMAIL}`,
          `Dirección de contacto: ${LEGAL_CONTACT_ADDRESS}`,
          `NIF de la asociación: ${LEGAL_NIF}`,
          `Situación registral: ${LEGAL_REGISTRY}`,
        ],
      },
      {
        title: '2. Datos que tratamos',
        items: [
          'Cuenta: nombre de usuario, email, teléfono, contraseña protegida mediante hash BCrypt y fecha de alta.',
          'Participación: inscripciones y actividad relacionada con rutas y eventos.',
          'Socios: número de socio, condición de fundador, estado de afiliación y comprobación de pertenencia al grupo comunitario. Los colaboradores autorizados solo deben acceder a los datos necesarios para verificar la condición de socio.',
          'Merch: nombre, email, teléfono, productos, talla, personalización, notas y, cuando proceda, datos necesarios para entrega.',
          'Pagos: estado, identificadores técnicos e importe. Los datos completos de tarjeta se introducen en Stripe y no se almacenan en Guateque Riders.',
          'Notificaciones: preferencias de email y constancia de altas o bajas por categoría.',
          'Contenido aportado: por ejemplo, fotografías subidas a galerías de rutas y los datos técnicos asociados a su gestión.',
        ],
      },
      {
        title: '3. Finalidades y bases jurídicas',
        items: [
          'Crear y mantener la cuenta, gestionar las solicitudes de afiliación y participación: ejecución de la relación solicitada o medidas precontractuales (artículo 6.1.b del RGPD).',
          'Gestionar inscripciones, pedidos, pagos, producción, entrega e incidencias cuando estén activos: ejecución de la relación y cumplimiento de obligaciones legales (artículos 6.1.b y 6.1.c).',
          'Enviar comunicaciones operativas necesarias para la relación con el usuario (artículo 6.1.b).',
          'Enviar avisos generales voluntarios: consentimiento revocable (artículo 6.1.a).',
          'Proteger la plataforma frente a fraude, abuso e incidentes de seguridad: interés legítimo en la seguridad, sujeto a ponderación (artículo 6.1.f).',
          'Publicar imágenes identificables con fines promocionales: consentimiento específico cuando sea necesario; participar en una ruta no implica autorizar su difusión.',
          'Los datos obligatorios del registro son necesarios para gestionar la cuenta; sin ellos no se puede completar el alta.',
        ],
      },
      {
        title: '4. Destinatarios',
        paragraphs: [
          'Los datos podrán ser tratados por proveedores necesarios para alojamiento, base de datos, correo electrónico o soporte técnico bajo las condiciones que correspondan.',
          'Si se activan pagos reales, Stripe procesará el pago mediante Checkout. Para preparar o entregar pedidos podrán comunicarse únicamente los datos necesarios al proveedor o servicio logístico correspondiente.',
          'No se venderán datos personales a terceros. El acceso a WhatsApp es voluntario y está sujeto a las condiciones de ese servicio. La verificación de socio debe limitarse a la información imprescindible.',
        ],
      },
      {
        title: '5. Transferencias internacionales',
        paragraphs: [
          'Si alguno de los proveedores utilizados trata datos fuera del Espacio Económico Europeo, antes de producción se comprobarán las garantías y mecanismos aplicables.',
        ],
      },
      {
        title: '6. Conservación',
        items: [
          'Los datos de cuenta se conservarán mientras la cuenta permanezca activa y posteriormente durante el tiempo necesario para atender responsabilidades que resulten aplicables.',
          'Los datos de pedidos y pagos se conservarán durante el tiempo necesario para gestionar el servicio y las obligaciones que correspondan si se activa la venta real.',
          'Las preferencias de comunicaciones se conservarán mientras sean necesarias para respetar la elección del usuario.',
          'Los contenidos aportados se conservarán mientras formen parte de la funcionalidad correspondiente o hasta que proceda su retirada.',
        ],
      },
      {
        title: '7. Derechos',
        paragraphs: [
          'Puedes solicitar acceso, rectificación, supresión, oposición, limitación y portabilidad cuando correspondan, así como retirar un consentimiento sin afectar a la licitud del tratamiento anterior.',
          `Para ejercer estos derechos puedes escribir a ${LEGAL_CONTACT_EMAIL}. También puede presentarse una reclamación ante la Agencia Española de Protección de Datos.`,
        ],
      },
      {
        title: '8. Almacenamiento técnico en el navegador',
        paragraphs: [
          'La aplicación utiliza almacenamiento local del navegador para mantener la sesión iniciada. Actualmente se almacenan el token técnico de autenticación y los datos mínimos del usuario necesarios para restaurar la sesión. Consulta la sección de Cookies y almacenamiento para conocer el detalle y cómo eliminar estos datos.',
        ],
      },
    ],
  },
  '/merch-terms': {
    eyebrow: 'Merchandising',
    title: 'Información de campaña Merch finalizada',
    intro:
      'Información aplicable a la campaña de merchandising ya realizada por Guateque Riders.',
    version: '11/11/2026',
    blocks: [
      {
        title: '1. Estado actual',
        paragraphs: [
          'La campaña de merchandising de Guateque Riders ha finalizado. Actualmente la plataforma no acepta nuevos pedidos, no permite abrir nuevas campañas en producción y no ofrece productos a la venta.',
          'El catálogo que pueda seguir visible tiene carácter informativo e histórico y no constituye una oferta de venta.',
        ],
      },
      {
        title: '2. Pedidos de la campaña finalizada',
        paragraphs: [
          'Los pedidos creados durante la campaña permanecen accesibles a las personas usuarias y al equipo administrador únicamente para consulta, seguimiento, entrega, atención de incidencias y conservación de la información necesaria.',
          'La plataforma conserva el estado del pedido, productos, cantidades, importes y demás datos asociados durante el tiempo necesario para gestionar la campaña finalizada y atender las obligaciones que resulten aplicables.',
        ],
      },
      {
        title: '3. Pagos',
        paragraphs: [
          'Guateque Riders no almacena números completos de tarjeta ni códigos CVC. Cuando un pago se haya procesado mediante un proveedor externo, la plataforma conserva únicamente los identificadores técnicos, estado e importe necesarios para relacionar el pago con el pedido.',
          'Actualmente Stripe y la creación de nuevas campañas permanecen desactivados en producción.',
        ],
      },
      {
        title: '4. Entrega e incidencias',
        paragraphs: [
          'Las incidencias relacionadas con pedidos de la campaña finalizada deberán atenderse mediante el canal de contacto publicado por Guateque Riders.',
          `Contacto para pedidos e incidencias: ${LEGAL_CONTACT_EMAIL}`,
        ],
      },
      {
        title: '5. Responsable de la campaña',
        paragraphs: [
          'Si la campaña realizada tuvo la consideración jurídica de venta a consumidores, deberá poder identificarse a la persona o entidad que actuó como responsable de esa operación y conservarse la documentación correspondiente durante los plazos aplicables.',
        ],
        items: [
          `Responsable documentado de la campaña: ${MERCH_SELLER}`,
        ],
      },
      {
        title: '6. Futuras campañas',
        paragraphs: [
          'La web no tiene actualmente prevista una nueva campaña de merchandising. Si en el futuro se reactivase esta funcionalidad, antes de aceptar nuevos pedidos se revisarían de nuevo las condiciones de venta, entrega, devoluciones, información legal y configuración de pagos.',
        ],
      },
    ],
  },

  '/cookies': {
    eyebrow: 'Navegación',
    title: 'Cookies y almacenamiento',
    intro:
      'Información sobre las tecnologías de almacenamiento utilizadas actualmente por Guateque Riders.',
    version: '11/11/2026',
    blocks: [
      {
        title: '1. Situación actual',
        paragraphs: [
          'Guateque Riders no utiliza actualmente cookies propias de analítica, publicidad comportamental ni marketing, ni integra herramientas propias de seguimiento con esas finalidades.',
          'Por este motivo, mientras se mantenga esta configuración, la web no muestra un banner para aceptar o rechazar cookies no necesarias.',
        ],
      },
      {
        title: '2. Almacenamiento técnico de sesión',
        paragraphs: [
          'Para mantener la sesión iniciada, la aplicación utiliza el almacenamiento local del navegador. Se guardan dos elementos técnicos: guateque.auth.token, que contiene el token de autenticación, y guateque.auth.user, que contiene los datos mínimos de usuario necesarios para restaurar la sesión.',
          'Durante la preapertura se utiliza además la cookie técnica __Host-guateque_preview, con duración de 24 horas, para restringir el acceso. No se utiliza para seguimiento publicitario.',
          'Estos datos se crean al iniciar sesión o registrarse y se eliminan al cerrar sesión. También pueden eliminarse manualmente borrando los datos del sitio desde la configuración del navegador.',
          'Este almacenamiento se utiliza únicamente para autenticación y funcionamiento de la cuenta; no se emplea para elaborar perfiles publicitarios ni medir el comportamiento del usuario con fines de marketing.',
        ],
      },
      {
        title: '3. Servicios externos',
        paragraphs: [
          'Los enlaces a Instagram o WhatsApp llevan al usuario fuera de Guateque Riders. Esos servicios gestionan sus propias cookies y tecnologías conforme a sus políticas.',
          'Cuando se utilice Stripe Checkout para pagos, el usuario será redirigido al entorno de Stripe. Stripe puede utilizar sus propias tecnologías necesarias para seguridad, prevención del fraude y procesamiento del pago conforme a su propia política.',
        ],
      },
      {
        title: '4. Consentimiento y cambios futuros',
        paragraphs: [
          'Si en el futuro se añaden analítica, publicidad, píxeles de seguimiento u otras tecnologías que no sean estrictamente necesarias, Guateque Riders bloqueará su uso hasta que se haya ofrecido la información y, cuando corresponda, se haya obtenido el consentimiento del usuario.',
          'En ese caso se incorporarán controles para aceptar, rechazar y configurar las categorías no necesarias con el mismo nivel de accesibilidad.',
        ],
      },
    ],
  },
}

export default function LegalInfoPage() {
  const { pathname } = useLocation()
  const section = SECTIONS[pathname] ?? SECTIONS['/legal']

  return (
    <section className="legal-info">
      <header className="legal-info__header">
        <span>{section.eyebrow}</span>
        <h1>{section.title}</h1>
        <p>{section.intro}</p>
        <small>Versión: {section.version}</small>
      </header>

      {section.requiresDefinition && !LEGAL_DETAILS_COMPLETE && (
        <div className="legal-info__notice">
          <strong>Definición pendiente antes de producción</strong>
          <p>{DEFINITION_NOTICE}</p>
        </div>
      )}

      <div className="legal-info__content">
        {section.blocks.map((block) => (
          <article className="legal-info__block" key={block.title}>
            <h2>{block.title}</h2>
            {block.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {block.items && (
              <ul>
                {block.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </article>
        ))}
      </div>

      <div className="legal-info__reference">
        <strong>{LEGAL_DETAILS_COMPLETE ? 'Información legal' : 'Revisión antes de producción'}</strong>
        <p>
          {LEGAL_DETAILS_COMPLETE
            ? 'Los datos del responsable y del canal de contacto se han configurado para esta versión de la plataforma.'
            : 'Antes de recoger datos personales deben completarse los datos reales del responsable y del canal de contacto. La campaña de Merch permanece cerrada y sin venta activa.'}
        </p>
      </div>
    </section>
  )
}
