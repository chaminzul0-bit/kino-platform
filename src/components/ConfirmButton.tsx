'use client'

/** Устгахын өмнө асууна. Form дотор submit товчны оронд. */
export default function ConfirmButton({ message, ...props }: { message: string } & React.ComponentProps<'button'>) {
  return (
    <button
      {...props}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault()
      }}
    />
  )
}
