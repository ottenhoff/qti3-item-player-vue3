<template>
  <div ref="root" class="qti-associate-interaction">

    <div ref="prompt" class="qti-prompt-wrapper"></div>

    <AssociateGroup
      ref="associategroup"
      :cardinality="cardinality"
      :shuffle="shuffle"
      :responseIdentifier="responseIdentifier"
      :maxAssociations="maxAssociations"
      :minAssociations="minAssociations"
      :priorState="priorState"
      @associateGroupReady="handleAssociateGroupReady"
      @associateGroupUpdate="handleAssociateGroupUpdate"
      @associateGroupAssociationsLimit="handleAssociationsLimit"
      v-bind="$attrs">
      <slot></slot>
    </AssociateGroup>
  </div>
</template>

<script>
/*
 * An associate interaction presents candidates with one set of choices and
 * allows them to create associations between pairs of choices. It must be
 * bound to a response variable with base-type pair and single or multiple
 * cardinality.
 */
import { store } from '@/store/store'
import QtiValidationException from '@/components/qti/exceptions/QtiValidationException'
import QtiEvaluationException from '@/components/qti/exceptions/QtiEvaluationException'
import QtiParseException from '@/components/qti/exceptions/QtiParseException'
import QtiAttributeValidation from '@/components/qti/validation/QtiAttributeValidation'
import AssociateGroup from '@/components/qti/interactions/AssociateGroup.vue'

const qtiAttributeValidation = new QtiAttributeValidation()

export default {
  name: 'QtiAssociateInteraction',

  components: {
    AssociateGroup
  },

  props: {
    responseIdentifier: {
      required: true,
      type: String
    },
    /*
     * The minimum number of associations required for a valid response.
     */
    minAssociations: {
      required: false,
      type: String,
      default: '0'
    },
    /*
     * The maximum number of associations allowed. A value of 0 means unlimited.
     */
    maxAssociations: {
      required: false,
      type: String,
      default: '1'
    },
    /*
     * If true, randomize the initial order of choices except fixed choices.
     */
    shuffle: {
      required: false,
      type: String,
      default: 'false'
    },
    dataMaxSelectionsMessage: {
      required: false,
      type: String
    },
    dataMinSelectionsMessage: {
      required: false,
      type: String
    }
  },

  data () {
    return {
      response: null,
      state: null,
      isValidResponse: false,
      choices: [],
      order: [],
      cardinality: 'single',
      minSelectionsMessage: '',
      maxSelectionsMessage: '',
      responseDeclaration: null,
      hasPrompts: false,
      isQtiValid: true,
      priorState: null
    }
  },

  methods: {

    getResponse () {
      return this.response
    },

    setResponse (response) {
      this.response = response
    },

    getState () {
      return this.state
    },

    setState (state) {
      this.state = state
    },

    getIsValid () {
      return this.isValidResponse
    },

    setIsValid (isValid) {
      this.isValidResponse = isValid
    },

    getInvalidResponseMessage () {
      return this.minSelectionsMessage
    },

    disable () {
      this.$refs.associategroup.disable()
    },

    enable () {
      this.$refs.associategroup.enable()
    },

    initializeValue (response) {
      this.setResponse(response)
      this.setState(this.computeState())
      this.updateValidity(this.computeIsValid())
    },

    resetValue () {
      console.log('[ResetValue][identifier]', this.responseIdentifier)

      this.setResponse(null)
      this.setState(null)
      this.priorState = null

      this.$refs.associategroup.resetGroupUI()
    },

    restoreValue (response) {
      this.setResponse(response)
      this.setState(this.computeState())
      this.updateValidity(this.computeIsValid())
    },

    getCardinality () {
      let rv = store.getResponseDeclaration(this.responseIdentifier)
      this.cardinality = (typeof rv !== 'undefined' ? rv.cardinality : 'single')
      return this.cardinality
    },

    getPrompts (slots) {
      let prompts = []

      if (!slots.default) return prompts

      slots.default().forEach((vnode) => {
        if (typeof vnode.type !== 'undefined') {
          if (vnode.type.name === 'QtiPrompt') {
            prompts.push(vnode)
          }
        }
      })

      return prompts
    },

    movePrompt () {
      if (!this.hasPrompts) return
      const node = this.$refs.root.querySelector('.qti-prompt')
      if (node !== null) {
        this.$refs.prompt.appendChild(node)
      }
    },

    handleAssociateGroupReady (data) {
      this.choices = data.choices
      this.order = data.order
      this.initializeValue(data.response)
    },

    handleAssociateGroupUpdate (data) {
      this.setResponse(data.response)
      this.order = data.order
      this.setState(this.computeState())
      this.updateValidity(this.computeIsValid())
    },

    handleAssociationsLimit () {
      store.NotifyInteractionSelectionsLimit(this.maxSelectionsMessage)
    },

    computeState () {
      if (this.priorState !== null) return this.priorState.state

      return {
        order: this.order
      }
    },

    getResponseArray () {
      const response = this.getResponse()
      if (response === null) return []
      return Array.isArray(response) ? response : [response]
    },

    computeIsValid () {
      const response = this.getResponseArray()
      const minRequired = this.minAssociations*1

      if (response.length < minRequired) return false

      for (let i = 0; i < this.choices.length; i++) {
        const choice = this.choices[i]
        const matchMin = choice.dataset.matchMin*1
        if (matchMin === 0) continue
        if (this.countChoiceAssociations(choice.dataset.identifier, response) < matchMin) {
          return false
        }
      }

      return true
    },

    countChoiceAssociations (identifier, response) {
      let count = 0

      response.forEach((pair) => {
        const identifiers = this.splitPair(pair)
        if (identifiers === null) return
        if ((identifiers[0] === identifier) || (identifiers[1] === identifier)) {
          count += 1
        }
      })

      return count
    },

    splitPair (pair) {
      if (pair === null) return null
      const identifiers = pair.trim().split(/\s+/)
      if (identifiers.length !== 2) return null
      return identifiers
    },

    evaluateValidity () {
      const priorValidity = this.getIsValid()
      const currentValidity = this.computeIsValid()
      if (priorValidity === currentValidity) return
      this.updateValidity(currentValidity)
    },

    updateValidity (isValid) {
      this.setIsValid(isValid)
      store.setInteractionIsValidResponse({
          identifier: this.responseIdentifier,
          isValidResponse: isValid
        })
    },

    computeMaxSelectionsMessage () {
      if (typeof this.dataMaxSelectionsMessage !== 'undefined') {
        this.maxSelectionsMessage = this.dataMaxSelectionsMessage
        return
      }
      this.maxSelectionsMessage = (this.maxAssociations*1 == 0) ? '' : 'You may make a maximum of ' + this.maxAssociations + ' association' + (this.maxAssociations*1 > 1 ? 's' : '') + ' for this question.'
    },

    computeMinSelectionsMessage () {
      if (typeof this.dataMinSelectionsMessage !== 'undefined') {
        this.minSelectionsMessage = this.dataMinSelectionsMessage
        return
      }

      if ((this.minAssociations*1) != 0) {
        this.minSelectionsMessage = 'You must make at least ' + this.minAssociations + ' association' + (this.minAssociations*1 > 1 ? 's' : '') + ' for this question.'
      }
    },

    validateMaxMinAssociations () {
      const maxAssociationsValue = qtiAttributeValidation.validatePositiveIntegerAttribute('max-associations', this.maxAssociations)
      const minAssociationsValue = qtiAttributeValidation.validatePositiveIntegerAttribute('min-associations', this.minAssociations)

      if ((maxAssociationsValue > 0) && (minAssociationsValue > maxAssociationsValue)) {
        throw new QtiValidationException('Invalid min-associations attribute "' + this.minAssociations + '". Must be less than or equal to max-associations attribute when max-associations attribute is greater than 0')
      }
    },

    validateResponseDeclaration () {
      if (this.responseDeclaration.baseType !== 'pair') {
        throw new QtiValidationException('qti-associate-interaction response variable must have base-type "pair"')
      }

      if ((this.cardinality !== 'single') && (this.cardinality !== 'multiple')) {
        throw new QtiValidationException('qti-associate-interaction cardinality must be "single" or "multiple"')
      }

      if (((this.maxAssociations*1) != 1) && (this.cardinality !== 'multiple')) {
        throw new QtiValidationException('qti-associate-interaction response variable must have "multiple" cardinality because max-associations is ' + this.maxAssociations)
      }

      if (((this.minAssociations*1) > 1) && (this.cardinality === 'single')) {
        throw new QtiValidationException('qti-associate-interaction response variable must have "multiple" cardinality because min-associations is ' + this.minAssociations)
      }
    },

    getPriorState (identifier) {
      const priorState = store.getItemContextStateVariable(identifier)

      if (priorState === null) return null

      if (!('value' in priorState)) {
        throw new QtiEvaluationException('Associate Interaction State Invalid.  "value" property not found.')
      }
      if (!('state' in priorState)) {
        throw new QtiEvaluationException('Associate Interaction State Invalid.  "state" property not found.')
      }
      if (!('order' in priorState.state)) {
        throw new QtiEvaluationException('Associate Interaction State Invalid.  "order" property not found.')
      }

      return priorState
    }
  },

  created () {
    try {
      this.responseDeclaration = qtiAttributeValidation.validateResponseIdentifierAttribute(store, this.responseIdentifier)

      this.priorState = this.getPriorState(this.responseIdentifier)

      this.validateMaxMinAssociations()
      this.cardinality = this.getCardinality()
      this.validateResponseDeclaration()
      this.hasPrompts = (this.getPrompts(this.$slots).length > 0 ? true : false)

      this.computeMinSelectionsMessage()
      this.computeMaxSelectionsMessage()
    } catch (err) {
      this.isQtiValid = false
      if (err.name === 'QtiValidationException') {
        throw new QtiValidationException(err.message)
      } else if (err.name === 'QtiParseException') {
        throw new QtiParseException(err.message)
      } else {
        throw new Error(err.message)
      }
    }
  },

  mounted () {
    if (this.isQtiValid) {
      try {
        this.movePrompt()

        store.defineInteraction({
            identifier: this.responseIdentifier,
            interactionType: 'Associate',
            node: this,
            resetValue: this.resetValue,
            isValidResponse: this.getIsValid(),
            invalidResponseMessage: this.getInvalidResponseMessage(),
            maxSelectionsMessage: this.maxSelectionsMessage
          })

        console.log('[' + this.$options.name + '][Identifier]', this.responseIdentifier)
      } catch (err) {
        this.isQtiValid = false
        console.log('[' + this.$options.name + '][ValidationError]', err.name, err.message)
        throw new QtiValidationException(err.message)
      }
    }
  }
}
</script>
