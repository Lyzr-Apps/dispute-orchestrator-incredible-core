import { useState } from 'react'
import { callAIAgent, type NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Send,
  Loader2,
  ChevronDown,
  ChevronUp,
  FileText,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  Clock,
  DollarSign,
  Calendar,
  Phone,
  Mail
} from 'lucide-react'

// =============================================================================
// AGENT IDs - Hardcoded from workflow
// =============================================================================

const AGENT_IDS = {
  disputeIntake: "696531aaee6d749fb303cd3a",
  transactionData: "6965315553963ad1e1150cef",
  sopCompliance: "69653169ee6d749fb303cd31",
  analysisOrchestrator: "6965318353963ad1e1150cf4",
  decisionPresenter: "696531c5ee6d749fb303cd3b"
}

// =============================================================================
// TypeScript Interfaces - Built from ACTUAL test responses
// =============================================================================

// Dispute Intake Agent Response
interface DisputeSummary {
  transaction_date: string
  transaction_amount: number
  merchant_name: string
  dispute_reason: string
  dispute_category: string
  customer_statement: string
}

interface AdditionalDetails {
  supporting_evidence: string[]
  previous_contact_with_merchant: boolean
  resolution_attempts: string
}

interface DisputeIntakeResult {
  dispute_summary: DisputeSummary
  additional_details: AdditionalDetails
  intake_status: string
  missing_information: string[]
  next_recommended_action: string
}

// Transaction Data Agent Response
interface CustomerTransaction {
  transaction_id: string
  date: string
  amount: number
  merchant: string
  status: string
}

interface PaymentHistory {
  payment_date: string
  amount: number
  status: string
}

interface MerchantDisputeHistory {
  dispute_id: string
  date: string
  outcome: string
  reason: string
}

interface TransactionDataResult {
  customer_transactions: CustomerTransaction[]
  payment_history: PaymentHistory[]
  merchant_dispute_history: MerchantDisputeHistory[]
  query_summary: string
}

// SOP Compliance Agent Response
interface ApplicablePolicy {
  policy_id: string
  policy_name: string
  description: string
}

interface EligibilityCriterion {
  criterion: string
  is_met: boolean
  notes: string
}

interface RequiredDocumentation {
  document_type: string
  description: string
  mandatory: boolean
}

interface SOPComplianceResult {
  applicable_policies: ApplicablePolicy[]
  eligibility_criteria: EligibilityCriterion[]
  required_documentation: RequiredDocumentation[]
  compliance_summary: string
  sources: string[]
}

// Analysis Orchestrator Response
interface TransactionFindings {
  summary: string
  key_data_points: string[]
}

interface SOPFindings {
  summary: string
  compliance_status: string
}

interface AnalysisOrchestratorResult {
  preliminary_decision: string
  decision_reasoning: string
  confidence_score: number
  transaction_findings: TransactionFindings
  sop_findings: SOPFindings
  recommended_next_steps: string[]
  requires_manual_review: boolean
}

// Decision Presenter Agent Response
interface NextStep {
  step: string
  deadline: string
  responsibility: string
}

interface Timeline {
  estimated_resolution_date: string
  review_period_days: number
}

interface ContactInformation {
  support_phone: string
  support_email: string
  case_reference: string
}

interface AppealInformation {
  can_appeal: boolean
  appeal_deadline: string
  appeal_process: string
}

interface DecisionPresenterResult {
  decision: string
  customer_message: string
  key_reasons: string[]
  next_steps: NextStep[]
  timeline: Timeline
  required_customer_actions: string[]
  contact_information: ContactInformation
  appeal_information: AppealInformation
}

// =============================================================================
// Chat Message Type
// =============================================================================

interface ChatMessage {
  id: string
  role: 'customer' | 'agent'
  content: string
  timestamp: Date
}

// =============================================================================
// Dispute Case Type
// =============================================================================

interface DisputeCase {
  id: string
  status: 'Pending' | 'Analyzing' | 'Approved' | 'Rejected' | 'Needs Review'
  merchant: string
  amount: number
  date: string
  reason: string
}

// =============================================================================
// Main Component
// =============================================================================

export default function Home() {
  // View State: 'portal' | 'analysis' | 'decision'
  const [currentView, setCurrentView] = useState<'portal' | 'analysis' | 'decision'>('portal')

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'agent',
      content: 'Hello! I\'m here to help you file a credit card dispute. Please describe the transaction you\'d like to dispute, including the merchant name, date, amount, and reason for the dispute.',
      timestamp: new Date()
    }
  ])
  const [inputMessage, setInputMessage] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  // Dispute Data State
  const [disputeIntakeData, setDisputeIntakeData] = useState<DisputeIntakeResult | null>(null)
  const [transactionData, setTransactionData] = useState<TransactionDataResult | null>(null)
  const [sopComplianceData, setSOPComplianceData] = useState<SOPComplianceResult | null>(null)
  const [analysisData, setAnalysisData] = useState<AnalysisOrchestratorResult | null>(null)
  const [decisionData, setDecisionData] = useState<DecisionPresenterResult | null>(null)

  // UI State
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isPresentingDecision, setIsPresentingDecision] = useState(false)
  const [expandedPanels, setExpandedPanels] = useState<Record<string, boolean>>({
    transaction: true,
    sop: true
  })

  // Sample Dispute History
  const [disputeHistory, setDisputeHistory] = useState<DisputeCase[]>([
    {
      id: 'D001',
      status: 'Approved',
      merchant: 'TechGadgets',
      amount: 299,
      date: '2024-12-15',
      reason: 'Non-delivery'
    },
    {
      id: 'D002',
      status: 'Pending',
      merchant: 'Restaurant Plus',
      amount: 85,
      date: '2024-12-20',
      reason: 'Duplicate charge'
    }
  ])

  // Current active case
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null)

  // =============================================================================
  // Helper Functions
  // =============================================================================

  const addMessage = (role: 'customer' | 'agent', content: string) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      role,
      content,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, newMessage])
  }

  const togglePanel = (panel: string) => {
    setExpandedPanels(prev => ({ ...prev, [panel]: !prev[panel] }))
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Approved':
      case 'APPROVED':
        return 'bg-green-500'
      case 'Rejected':
      case 'REJECTED':
        return 'bg-red-500'
      case 'Pending':
      case 'NEEDS_MORE_INFO':
        return 'bg-yellow-500'
      case 'Analyzing':
        return 'bg-blue-500'
      case 'Needs Review':
      case 'NEEDS_REVIEW':
        return 'bg-orange-500'
      default:
        return 'bg-gray-500'
    }
  }

  // =============================================================================
  // API Call Handlers
  // =============================================================================

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isProcessing) return

    const userMessage = inputMessage
    setInputMessage('')
    addMessage('customer', userMessage)
    setIsProcessing(true)

    try {
      const result = await callAIAgent(userMessage, AGENT_IDS.disputeIntake)

      if (result.success && result.response.status === 'success') {
        const intakeResult = result.response.result as DisputeIntakeResult
        setDisputeIntakeData(intakeResult)

        // Add agent response
        if (intakeResult.next_recommended_action) {
          addMessage('agent', intakeResult.next_recommended_action)
        }

        // If we have complete dispute summary, create a case
        if (intakeResult.dispute_summary && intakeResult.intake_status !== 'NEEDS_MORE_INFO') {
          const newCase: DisputeCase = {
            id: `D${Date.now().toString().slice(-3)}`,
            status: 'Pending',
            merchant: intakeResult.dispute_summary.merchant_name,
            amount: intakeResult.dispute_summary.transaction_amount,
            date: intakeResult.dispute_summary.transaction_date,
            reason: intakeResult.dispute_summary.dispute_category
          }
          setDisputeHistory(prev => [newCase, ...prev])
          setActiveCaseId(newCase.id)
        }
      } else {
        addMessage('agent', 'I apologize, but I encountered an error processing your request. Please try again.')
      }
    } catch (error) {
      addMessage('agent', 'I apologize, but there was a connection error. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleAnalyzeDispute = async () => {
    if (!disputeIntakeData) return

    setIsAnalyzing(true)

    try {
      // Create analysis request message
      const analysisMessage = `Analyze dispute case: Customer charged $${disputeIntakeData.dispute_summary.transaction_amount} by ${disputeIntakeData.dispute_summary.merchant_name} on ${disputeIntakeData.dispute_summary.transaction_date}, claims ${disputeIntakeData.dispute_summary.dispute_category}, ${disputeIntakeData.additional_details.resolution_attempts}`

      // Call Transaction Data Agent
      const transactionResult = await callAIAgent(
        `Retrieve transaction history for customer dispute: charge of $${disputeIntakeData.dispute_summary.transaction_amount} from ${disputeIntakeData.dispute_summary.merchant_name} on ${disputeIntakeData.dispute_summary.transaction_date}, customer claims ${disputeIntakeData.dispute_summary.dispute_category}`,
        AGENT_IDS.transactionData
      )

      if (transactionResult.success && transactionResult.response.status === 'success') {
        setTransactionData(transactionResult.response.result as TransactionDataResult)
      }

      // Call SOP Compliance Agent
      const sopResult = await callAIAgent(
        `Check dispute eligibility for ${disputeIntakeData.dispute_summary.dispute_category} claim: $${disputeIntakeData.dispute_summary.transaction_amount} charge, merchant contacted with ${disputeIntakeData.additional_details.resolution_attempts}`,
        AGENT_IDS.sopCompliance
      )

      if (sopResult.success && sopResult.response.status === 'success') {
        setSOPComplianceData(sopResult.response.result as SOPComplianceResult)
      }

      // Call Analysis Orchestrator
      const analysisResult = await callAIAgent(analysisMessage, AGENT_IDS.analysisOrchestrator)

      if (analysisResult.success && analysisResult.response.status === 'success') {
        setAnalysisData(analysisResult.response.result as AnalysisOrchestratorResult)

        // Update case status
        if (activeCaseId) {
          setDisputeHistory(prev => prev.map(c =>
            c.id === activeCaseId
              ? { ...c, status: 'Analyzing' }
              : c
          ))
        }

        // Switch to analysis view
        setCurrentView('analysis')
      }
    } catch (error) {
      console.error('Analysis error:', error)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handlePresentDecision = async () => {
    if (!analysisData) return

    setIsPresentingDecision(true)

    try {
      const decisionMessage = analysisData.preliminary_decision === 'APPROVED'
        ? `Present decision for approved dispute: $${disputeIntakeData?.dispute_summary.transaction_amount} ${disputeIntakeData?.dispute_summary.merchant_name} charge reversed due to ${disputeIntakeData?.dispute_summary.dispute_category} and merchant non-response, meets SOP criteria for chargeback`
        : `Present decision for dispute requiring review: $${disputeIntakeData?.dispute_summary.transaction_amount} ${disputeIntakeData?.dispute_summary.merchant_name} charge, ${analysisData.decision_reasoning}`

      const result = await callAIAgent(decisionMessage, AGENT_IDS.decisionPresenter)

      if (result.success && result.response.status === 'success') {
        setDecisionData(result.response.result as DecisionPresenterResult)

        // Update case status based on decision
        if (activeCaseId) {
          const newStatus = (result.response.result as DecisionPresenterResult).decision === 'APPROVED'
            ? 'Approved'
            : analysisData.requires_manual_review
              ? 'Needs Review'
              : 'Rejected'

          setDisputeHistory(prev => prev.map(c =>
            c.id === activeCaseId
              ? { ...c, status: newStatus as any }
              : c
          ))
        }

        // Switch to decision view
        setCurrentView('decision')
      }
    } catch (error) {
      console.error('Decision presentation error:', error)
    } finally {
      setIsPresentingDecision(false)
    }
  }

  // =============================================================================
  // View Components
  // =============================================================================

  const renderPortalView = () => (
    <div className="flex h-screen bg-gray-50">
      {/* Left Sidebar - 20% */}
      <div className="w-1/5 bg-[#1a365d] text-white p-4 flex flex-col">
        <div className="mb-8">
          <h2 className="text-xl font-bold mb-2">Dispute Portal</h2>
          <p className="text-sm text-gray-300">Credit Card Disputes</p>
        </div>

        <div className="flex-1">
          <h3 className="text-sm font-semibold mb-3 text-gray-300">Dispute History</h3>
          <ScrollArea className="h-[calc(100vh-200px)]">
            <div className="space-y-2">
              {disputeHistory.map(dispute => (
                <Card
                  key={dispute.id}
                  className={`cursor-pointer transition-colors ${
                    activeCaseId === dispute.id
                      ? 'bg-[#0d9488] border-[#0d9488]'
                      : 'bg-white/10 border-white/20 hover:bg-white/20'
                  }`}
                  onClick={() => setActiveCaseId(dispute.id)}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono text-gray-300">{dispute.id}</span>
                      <Badge className={`${getStatusColor(dispute.status)} text-white text-xs`}>
                        {dispute.status}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-white mb-1">{dispute.merchant}</p>
                    <p className="text-xs text-gray-300">${dispute.amount} - {dispute.reason}</p>
                    <p className="text-xs text-gray-400 mt-1">{dispute.date}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Main Chat Area - 80% */}
      <div className="flex-1 flex flex-col">
        {/* Chat Messages */}
        <div className="flex-1 p-6 overflow-hidden">
          <ScrollArea className="h-full pr-4">
            <div className="space-y-4 max-w-4xl mx-auto">
              {messages.map(message => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'customer' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg p-4 ${
                      message.role === 'customer'
                        ? 'bg-[#0d9488] text-white'
                        : 'bg-white border border-gray-200 text-gray-800'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    <p className={`text-xs mt-2 ${
                      message.role === 'customer' ? 'text-teal-100' : 'text-gray-500'
                    }`}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
              {isProcessing && (
                <div className="flex justify-start">
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0d9488]" />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Case Summary Card - Shows when intake complete */}
        {disputeIntakeData && disputeIntakeData.dispute_summary && (
          <div className="px-6 pb-4">
            <Card className="border-2 border-[#0d9488] max-w-4xl mx-auto">
              <CardHeader className="bg-gradient-to-r from-[#1a365d] to-[#0d9488] text-white">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Dispute Summary
                </CardTitle>
                <CardDescription className="text-gray-200">
                  Case details extracted from your description
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Merchant</p>
                    <p className="font-semibold">{disputeIntakeData.dispute_summary.merchant_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Amount</p>
                    <p className="font-semibold text-lg">${disputeIntakeData.dispute_summary.transaction_amount}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Transaction Date</p>
                    <p className="font-semibold">{disputeIntakeData.dispute_summary.transaction_date}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Dispute Reason</p>
                    <p className="font-semibold capitalize">{disputeIntakeData.dispute_summary.dispute_category}</p>
                  </div>
                </div>

                <Separator className="my-4" />

                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">Customer Statement</p>
                  <p className="text-sm bg-gray-50 p-3 rounded border border-gray-200">
                    {disputeIntakeData.dispute_summary.dispute_reason}
                  </p>
                </div>

                {disputeIntakeData.intake_status !== 'NEEDS_MORE_INFO' && (
                  <Button
                    onClick={handleAnalyzeDispute}
                    disabled={isAnalyzing}
                    className="w-full bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
                    size="lg"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Analyzing Dispute...
                      </>
                    ) : (
                      'Analyze Dispute'
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Chat Input */}
        <div className="border-t border-gray-200 p-4 bg-white">
          <div className="max-w-4xl mx-auto flex gap-2">
            <Input
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              placeholder="Describe your dispute (merchant, date, amount, reason)..."
              className="flex-1"
              disabled={isProcessing}
            />
            <Button
              onClick={handleSendMessage}
              disabled={isProcessing || !inputMessage.trim()}
              className="bg-[#0d9488] hover:bg-[#0d9488]/90"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )

  const renderAnalysisView = () => (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#1a365d] text-white p-6">
        <div className="max-w-6xl mx-auto">
          <Button
            onClick={() => setCurrentView('portal')}
            variant="outline"
            className="mb-4 bg-white/10 border-white/20 text-white hover:bg-white/20"
          >
            Back to Portal
          </Button>
          <h1 className="text-3xl font-bold">Dispute Analysis Results</h1>
          <p className="text-gray-300 mt-2">
            Comprehensive review of transaction data and policy compliance
          </p>
        </div>
      </div>

      {/* Analysis Content */}
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Transaction Findings Panel */}
        {transactionData && (
          <Card className="border-2 border-gray-200">
            <CardHeader
              className="cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => togglePanel('transaction')}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <DollarSign className="w-6 h-6 text-[#0d9488]" />
                  <div>
                    <CardTitle>Transaction Findings</CardTitle>
                    <CardDescription>Database records and transaction history</CardDescription>
                  </div>
                </div>
                {expandedPanels.transaction ? (
                  <ChevronUp className="w-5 h-5 text-gray-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                )}
              </div>
            </CardHeader>
            {expandedPanels.transaction && (
              <CardContent className="pt-6">
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Summary</h4>
                  <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded border border-gray-200">
                    {analysisData?.transaction_findings.summary || transactionData.query_summary}
                  </p>
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Customer Transactions</h4>
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="text-left p-3 text-sm font-semibold">Transaction ID</th>
                          <th className="text-left p-3 text-sm font-semibold">Date</th>
                          <th className="text-left p-3 text-sm font-semibold">Merchant</th>
                          <th className="text-left p-3 text-sm font-semibold">Amount</th>
                          <th className="text-left p-3 text-sm font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactionData.customer_transactions.map((tx, i) => (
                          <tr key={i} className="border-t border-gray-200">
                            <td className="p-3 text-sm font-mono">{tx.transaction_id}</td>
                            <td className="p-3 text-sm">{tx.date}</td>
                            <td className="p-3 text-sm">{tx.merchant}</td>
                            <td className="p-3 text-sm font-semibold">${tx.amount.toFixed(2)}</td>
                            <td className="p-3 text-sm">
                              <Badge className="bg-green-100 text-green-800">{tx.status}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Merchant Dispute History</h4>
                  <div className="space-y-2">
                    {transactionData.merchant_dispute_history.map((dispute, i) => (
                      <div key={i} className="p-3 bg-gray-50 rounded border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono text-sm">{dispute.dispute_id}</span>
                          <Badge className={
                            dispute.outcome.includes('customer favor')
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }>
                            {dispute.outcome}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-700">
                          {dispute.reason} - {dispute.date}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {analysisData?.transaction_findings.key_data_points && (
                  <div>
                    <h4 className="font-semibold mb-3">Key Data Points</h4>
                    <ul className="space-y-2">
                      {analysisData.transaction_findings.key_data_points.map((point, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <CheckCircle className="w-4 h-4 text-[#0d9488] mt-0.5 flex-shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        )}

        {/* SOP Compliance Panel */}
        {sopComplianceData && (
          <Card className="border-2 border-gray-200">
            <CardHeader
              className="cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => togglePanel('sop')}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-6 h-6 text-[#0d9488]" />
                  <div>
                    <CardTitle>SOP Compliance Analysis</CardTitle>
                    <CardDescription>Policy matching and eligibility assessment</CardDescription>
                  </div>
                </div>
                {expandedPanels.sop ? (
                  <ChevronUp className="w-5 h-5 text-gray-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                )}
              </div>
            </CardHeader>
            {expandedPanels.sop && (
              <CardContent className="pt-6">
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Applicable Policies</h4>
                  {sopComplianceData.applicable_policies.map((policy, i) => (
                    <div key={i} className="p-4 bg-blue-50 rounded border border-blue-200 mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className="bg-blue-600 text-white">{policy.policy_id}</Badge>
                        <span className="font-semibold">{policy.policy_name}</span>
                      </div>
                      <p className="text-sm text-gray-700">{policy.description}</p>
                    </div>
                  ))}
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Eligibility Criteria</h4>
                  <div className="space-y-3">
                    {sopComplianceData.eligibility_criteria.map((criterion, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded border border-gray-200">
                        {criterion.is_met ? (
                          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1">
                          <p className="font-medium text-sm mb-1">{criterion.criterion}</p>
                          <p className="text-sm text-gray-600">{criterion.notes}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Required Documentation</h4>
                  <div className="space-y-2">
                    {sopComplianceData.required_documentation.map((doc, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded border border-gray-200">
                        <AlertCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                          doc.mandatory ? 'text-orange-600' : 'text-gray-400'
                        }`} />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">{doc.document_type}</span>
                            {doc.mandatory && (
                              <Badge className="bg-orange-100 text-orange-800 text-xs">Mandatory</Badge>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{doc.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-3">Compliance Summary</h4>
                  <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded border border-gray-200">
                    {analysisData?.sop_findings.summary || sopComplianceData.compliance_summary}
                  </p>
                  {analysisData?.sop_findings.compliance_status && (
                    <Badge className={`mt-3 ${
                      analysisData.sop_findings.compliance_status === 'FULL'
                        ? 'bg-green-600'
                        : 'bg-orange-600'
                    } text-white`}>
                      Status: {analysisData.sop_findings.compliance_status}
                    </Badge>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
        )}

        {/* Decision Card */}
        {analysisData && (
          <Card className="border-2 border-[#0d9488]">
            <CardHeader className="bg-gradient-to-r from-[#1a365d] to-[#0d9488] text-white">
              <CardTitle className="flex items-center gap-2">
                Preliminary Decision
              </CardTitle>
              <CardDescription className="text-gray-200">
                AI-powered analysis recommendation
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-4">
                  <Badge className={`${getStatusColor(analysisData.preliminary_decision)} text-white text-lg px-4 py-2`}>
                    {analysisData.preliminary_decision}
                  </Badge>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Confidence:</span>
                    <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0d9488]"
                        style={{ width: `${analysisData.confidence_score * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold">{(analysisData.confidence_score * 100).toFixed(0)}%</span>
                  </div>
                </div>

                <h4 className="font-semibold mb-3">Reasoning</h4>
                <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded border border-gray-200 whitespace-pre-wrap">
                  {analysisData.decision_reasoning}
                </p>
              </div>

              {analysisData.recommended_next_steps && analysisData.recommended_next_steps.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Recommended Next Steps</h4>
                  <ul className="space-y-2">
                    {analysisData.recommended_next_steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="text-[#0d9488] font-bold flex-shrink-0">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysisData.requires_manual_review && (
                <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded">
                  <div className="flex items-center gap-2 text-yellow-800">
                    <AlertCircle className="w-5 h-5" />
                    <span className="font-semibold">Manual Review Required</span>
                  </div>
                  <p className="text-sm text-yellow-700 mt-2">
                    This case requires additional review by a specialist before final decision.
                  </p>
                </div>
              )}

              <Button
                onClick={handlePresentDecision}
                disabled={isPresentingDecision}
                className="w-full bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
                size="lg"
              >
                {isPresentingDecision ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating Customer Decision...
                  </>
                ) : (
                  'Present Decision to Customer'
                )}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )

  const renderDecisionView = () => (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#1a365d] text-white p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            onClick={() => setCurrentView('analysis')}
            variant="outline"
            className="mb-4 bg-white/10 border-white/20 text-white hover:bg-white/20"
          >
            Back to Analysis
          </Button>
          <h1 className="text-3xl font-bold">Dispute Decision</h1>
          <p className="text-gray-300 mt-2">
            Final decision and next steps
          </p>
        </div>
      </div>

      {/* Decision Content */}
      {decisionData && (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
          {/* Decision Hero Section */}
          <Card className={`border-4 ${
            decisionData.decision === 'APPROVED'
              ? 'border-green-500 bg-green-50'
              : 'border-orange-500 bg-orange-50'
          }`}>
            <CardContent className="pt-8 pb-8 text-center">
              <div className="flex justify-center mb-4">
                {decisionData.decision === 'APPROVED' ? (
                  <CheckCircle className="w-20 h-20 text-green-600" />
                ) : (
                  <AlertCircle className="w-20 h-20 text-orange-600" />
                )}
              </div>
              <Badge className={`${
                decisionData.decision === 'APPROVED'
                  ? 'bg-green-600'
                  : 'bg-orange-600'
              } text-white text-2xl px-6 py-3 mb-4`}>
                {decisionData.decision}
              </Badge>
              <p className="text-lg text-gray-800 max-w-2xl mx-auto">
                {decisionData.customer_message}
              </p>
            </CardContent>
          </Card>

          {/* Key Reasons Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#0d9488]" />
                Key Reasons for Decision
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {decisionData.key_reasons.map((reason, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-[#0d9488] flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{reason}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Next Steps Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#0d9488]" />
                Next Steps
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {decisionData.next_steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-4 p-4 bg-gray-50 rounded border border-gray-200">
                    <div className="flex-shrink-0 w-8 h-8 bg-[#0d9488] text-white rounded-full flex items-center justify-center font-bold">
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold mb-1">{step.step}</p>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {step.deadline}
                        </span>
                        <Badge className="bg-blue-100 text-blue-800">
                          {step.responsibility}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#0d9488]" />
                Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded border border-gray-200">
                  <p className="text-sm text-gray-600 mb-1">Estimated Resolution Date</p>
                  <p className="text-lg font-semibold">{decisionData.timeline.estimated_resolution_date}</p>
                </div>
                <div className="p-4 bg-gray-50 rounded border border-gray-200">
                  <p className="text-sm text-gray-600 mb-1">Review Period</p>
                  <p className="text-lg font-semibold">
                    {decisionData.timeline.review_period_days} {decisionData.timeline.review_period_days === 1 ? 'day' : 'days'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Required Customer Actions */}
          {decisionData.required_customer_actions && decisionData.required_customer_actions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Required Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {decisionData.required_customer_actions.map((action, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <AlertCircle className="w-4 h-4 text-orange-600 mt-0.5 flex-shrink-0" />
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-[#0d9488]" />
                  <div>
                    <p className="text-sm text-gray-600">Support Phone</p>
                    <p className="font-semibold">{decisionData.contact_information.support_phone}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-[#0d9488]" />
                  <div>
                    <p className="text-sm text-gray-600">Support Email</p>
                    <p className="font-semibold">{decisionData.contact_information.support_email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#0d9488]" />
                  <div>
                    <p className="text-sm text-gray-600">Case Reference</p>
                    <p className="font-semibold font-mono">{decisionData.contact_information.case_reference}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Appeal Information */}
          {decisionData.appeal_information && (
            <Card>
              <CardHeader>
                <CardTitle>Appeal Information</CardTitle>
              </CardHeader>
              <CardContent>
                {decisionData.appeal_information.can_appeal ? (
                  <div className="space-y-3">
                    <p className="text-sm">
                      You have the right to appeal this decision.
                    </p>
                    <div className="p-4 bg-blue-50 rounded border border-blue-200">
                      <p className="text-sm text-gray-700 mb-2">
                        <strong>Appeal Deadline:</strong> {decisionData.appeal_information.appeal_deadline}
                      </p>
                      <p className="text-sm text-gray-700">
                        <strong>Process:</strong> {decisionData.appeal_information.appeal_process}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-700">
                    {decisionData.appeal_information.appeal_process}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex gap-4">
            <Button
              onClick={() => window.print()}
              className="flex-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Decision Letter
            </Button>
            <Button
              onClick={() => {
                setCurrentView('portal')
                setDisputeIntakeData(null)
                setTransactionData(null)
                setSOPComplianceData(null)
                setAnalysisData(null)
                setDecisionData(null)
                setActiveCaseId(null)
                setMessages([{
                  id: '1',
                  role: 'agent',
                  content: 'Hello! I\'m here to help you file a credit card dispute. Please describe the transaction you\'d like to dispute, including the merchant name, date, amount, and reason for the dispute.',
                  timestamp: new Date()
                }])
              }}
              className="flex-1 bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
            >
              File New Dispute
            </Button>
          </div>
        </div>
      )}
    </div>
  )

  // =============================================================================
  // Main Render
  // =============================================================================

  return (
    <>
      {currentView === 'portal' && renderPortalView()}
      {currentView === 'analysis' && renderAnalysisView()}
      {currentView === 'decision' && renderDecisionView()}
    </>
  )
}
