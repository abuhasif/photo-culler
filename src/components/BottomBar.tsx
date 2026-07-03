interface BottomBarProps {
  message: string
}

export default function BottomBar({ message }: BottomBarProps) {
  return (
    <footer className="statusbar">
      <span>{message}</span>
      <span>P like 3 star | X reject | 1-5 rate | arrows navigate</span>
    </footer>
  )
}
