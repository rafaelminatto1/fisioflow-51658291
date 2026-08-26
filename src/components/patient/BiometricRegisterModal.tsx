import React, { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Camera, CheckCircle } from "lucide-react";

interface BiometricRegisterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
}

export function BiometricRegisterModal({
  open,
  onOpenChange,
  patientId: _patientId,
  patientName,
}: BiometricRegisterModalProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (open) {
      startCamera();
    } else {
      stopCamera();
      setSuccess(false);
      setErrorMsg(null);
    }
  }, [open]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setErrorMsg(null);
    } catch (err) {
      console.error(err);
      setErrorMsg("Permissão de câmera negada ou câmera indisponível.");
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureBiometrics = async () => {
    if (!videoRef.current) return;
    setIsScanning(true);
    setErrorMsg(null);

    try {
      const { extractFaceVector, descriptorToArray } = await import("@/lib/faceRecognition");
      const descriptor = await extractFaceVector(videoRef.current);

      if (!descriptor) {
        setErrorMsg("Rosto não detectado de forma clara. Tente novamente.");
        setIsScanning(false);
        return;
      }

      // Envia para o backend
      const res = await fetch("/api/checkin/biometrics/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          faceDescriptor: descriptorToArray(descriptor),
        }),
      });

      if (!res.ok) throw new Error("Erro na API");

      setSuccess(true);
      stopCamera();
    } catch (err) {
      console.error(err);
      setErrorMsg("Erro ao salvar biometria no servidor.");
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border-slate-200">
        <DialogHeader>
          <DialogTitle>Cadastro Biométrico</DialogTitle>
          <DialogDescription>
            Cadastre a biometria facial de {patientName} para permitir o auto check-in no totem.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center p-4">
          {!success ? (
            <>
              <div className="relative w-full aspect-square max-w-sm rounded-xl overflow-hidden bg-slate-900 mb-6">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover transform -scale-x-100"
                />
                {!cameraActive && !errorMsg && (
                  <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                    Iniciando câmera...
                  </div>
                )}
                {errorMsg && (
                  <div className="absolute inset-0 flex items-center justify-center text-red-400 bg-slate-900/80 p-4 text-center font-medium">
                    {errorMsg}
                  </div>
                )}
                
                {/* Retículo (Guide) */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className={`w-48 h-64 border-2 rounded-[40%] transition-colors duration-300 ${isScanning ? 'border-indigo-500 animate-pulse' : 'border-white/40'}`} />
                </div>
              </div>

              <Button 
                size="lg" 
                className="w-full" 
                onClick={captureBiometrics}
                disabled={!cameraActive || isScanning}
              >
                {isScanning ? "Extraindo Vetores..." : "Capturar Rosto"}
                {!isScanning && <Camera className="ml-2 w-5 h-5" />}
              </Button>
            </>
          ) : (
            <div className="py-12 flex flex-col items-center text-center">
              <CheckCircle className="w-20 h-20 text-emerald-500 mb-6" />
              <h3 className="text-xl font-bold text-slate-800 mb-2">Sucesso!</h3>
              <p className="text-slate-600">
                A biometria facial foi registrada. O paciente já pode utilizar o totem de check-in automático.
              </p>
              <Button className="mt-8 w-full" onClick={() => onOpenChange(false)}>
                Concluir
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
