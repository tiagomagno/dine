'use client';

export interface WizardStep {
    step: number;
    label: string;
}

interface StepNavigationProps {
    steps: WizardStep[];
    currentStep: number;
}

export default function StepNavigation({ steps, currentStep }: StepNavigationProps) {
    return (
        <nav aria-label="Etapas do cadastro" className="w-full md:w-64 shrink-0 md:sticky md:top-24">
            <ol className="flex flex-row md:flex-col gap-0 overflow-x-auto md:overflow-visible">
                {steps.map((item, index) => {
                    const isDone = item.step < currentStep;
                    const isCurrent = item.step === currentStep;
                    const isLast = index === steps.length - 1;

                    return (
                        <li key={item.step} className="flex md:flex-col items-center md:items-stretch shrink-0">
                            <div className="flex items-center gap-3 py-1 md:py-0">
                                <div
                                    aria-current={isCurrent ? 'step' : undefined}
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors ${isDone
                                        ? 'bg-green-500 border-green-500 text-white'
                                        : isCurrent
                                            ? 'border-[#e9463c] text-[#e9463c] bg-white'
                                            : 'border-gray-200 text-gray-300 bg-white'
                                        }`}
                                >
                                    {isDone ? (
                                        <span className="material-symbols-outlined text-lg">check</span>
                                    ) : (
                                        item.step
                                    )}
                                </div>
                                <span
                                    className={`hidden md:inline text-sm ${isCurrent
                                        ? 'font-bold text-[#e9463c]'
                                        : isDone
                                            ? 'font-medium text-gray-700'
                                            : 'text-gray-400'
                                        }`}
                                >
                                    {item.label}
                                </span>
                            </div>
                            {!isLast && (
                                <div
                                    className={`hidden md:block ml-[17px] w-0.5 h-6 ${isDone ? 'bg-green-500' : 'bg-gray-200'
                                        }`}
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
