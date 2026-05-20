<template>
  <div
    ref="root"
    class="qti-associate-group-wrapper">
    <ul
      ref="choicegroup"
      role="listbox"
      aria-multiselectable="true"
      class="qti-associate-choice-list">
      <slot></slot>
    </ul>
    <ul
      ref="pairlist"
      aria-live="polite"
      class="qti-associate-pair-list">
    </ul>
    <div
      ref="status"
      aria-live="polite"
      class="qti-visually-hidden">
    </div>
  </div>
</template>

<script>
import QtiValidationException from '@/components/qti/exceptions/QtiValidationException'
import QtiEvaluationException from '@/components/qti/exceptions/QtiEvaluationException'
import QtiAttributeValidation from '@/components/qti/validation/QtiAttributeValidation'
import QtiProcessing from '@/components/qti/processing/utils/QtiProcessing'
import AssociateInteractionWidget from '@/components/qti/interactions/widgets/AssociateInteractionWidget'

const qtiAttributeValidation = new QtiAttributeValidation()
const qtiProcessing = new QtiProcessing()

export default {

  emits: [
    'associateGroupReady',
    'associateGroupUpdate',
    'associateGroupAssociationsLimit'
  ],

  props: {
    responseIdentifier: {
      required: true,
      type: String
    },
    cardinality: {
      required: true,
      type: String
    },
    shuffle: {
      required: false,
      type: String,
      default: 'false'
    },
    maxAssociations: {
      required: false,
      type: String,
      default: '1'
    },
    minAssociations: {
      required: false,
      type: String,
      default: '0'
    },
    priorState: {
      required: false,
      type: Object,
      default: null
    }
  },

  data () {
    return {
      choices: [],
      order: [],
      response: null,
      isShuffle: false,
      hasPrompt: false,
      associable: null,
      isQtiValid: true
    }
  },

  computed: {

    computedMaxAssociations () {
      return this.maxAssociations*1
    }

  },

  methods: {

    getResponse () {
      return this.response
    },

    setResponse (response) {
      this.response = response
    },

    disable () {
      if (this.associable === null) return
      this.associable.toggleDisable(true)
    },

    enable () {
      if (this.associable === null) return
      this.associable.toggleDisable(false)
    },

    validateChildren () {
      let hasAssociableChoice = false

      if (!this.$slots.default) {
        throw new QtiValidationException('Must have at least 1 qti-simple-associable-choice')
      }

      this.flattenSlots(this.$slots.default()).forEach((slot) => {
        if (qtiAttributeValidation.isValidSlot(slot)) {
          if (slot.type.name === 'QtiPrompt') {
            if (hasAssociableChoice) {
              throw new QtiValidationException('Invalid element order. qti-prompt must come before qti-simple-associable-choice elements')
            }

            if (!this.hasPrompt) return this.hasPrompt = true

            throw new QtiValidationException('Maximum of 1 qti-prompt element permitted')
          }

          if (slot.type.name === 'QtiSimpleAssociableChoice') return hasAssociableChoice = true

          throw new QtiValidationException('Node is not a qti-simple-associable-choice: "' + slot.type.name + '"')
        }
      })

      if (!hasAssociableChoice) {
        throw new QtiValidationException('Must have at least 1 qti-simple-associable-choice')
      }
    },

    flattenSlots (slots) {
      let flattened = []

      slots.forEach((slot) => {
        if (Array.isArray(slot.children)) {
          flattened = flattened.concat(this.flattenSlots(slot.children))
          return
        }

        flattened.push(slot)
      })

      return flattened
    },

    processChildren () {
      this.choices = Array.from(this.$refs.choicegroup.querySelectorAll(':scope > .qti-simple-associable-choice'))
    },

    processGroupUI (response) {
      if (this.associable !== null) {
        this.associable.destroy()
        this.associable = null
      }

      this.processChoiceOrder()
      this.saveChoiceOrder()

      this.associable = new AssociateInteractionWidget(this.$refs.root, {
        cardinality: this.cardinality,
        maxAssociations: this.computedMaxAssociations,
        response: response,
        onReady: this.handleWidgetReady,
        onUpdate: this.handleWidgetUpdate,
        onAssociationsLimit: this.handleAssociationsLimit
      })
    },

    processChoiceOrder () {
      let container = this.createContainer()

      this.choices.splice(0, this.choices.length)

      container.forEach((choice) => {
        this.$refs.choicegroup.appendChild(choice.node)
        this.choices.push(choice.node)
      }, this)
    },

    createContainer () {
      let container = []

      if (this.priorState !== null) {
        this.priorState.state.order.forEach((identifier) => {
          const choice = this.findChoiceByIdentifier(identifier)
          if (choice !== null) {
            container.push({
              fixed: (choice.dataset.fixed === 'true'),
              node: choice
            })
          }
        }, this)
        return container
      }

      this.choices.forEach((choice) => {
        container.push({
          fixed: (choice.dataset.fixed === 'true'),
          node: choice
        })
      })

      if (this.isShuffle) {
        qtiProcessing.shuffleArrayFixed(container)
      }

      return container
    },

    saveChoiceOrder () {
      this.order = []

      this.choices.forEach((choice) => {
        this.order.push(choice.dataset.identifier)
      })
    },

    findChoiceByIdentifier (identifier) {
      for (let i = 0; i < this.choices.length; i++) {
        if (this.choices[i].dataset.identifier === identifier) {
          return this.choices[i]
        }
      }

      throw new QtiEvaluationException('Associate Interaction State Invalid. Choice identifier "' + identifier + '" not found.')
    },

    resetGroupUI () {
      this.processGroupUI(null)
    },

    handleWidgetReady (data) {
      this.setResponse(data.response)

      this.$emit('associateGroupReady', {
        response: this.getResponse(),
        choices: this.choices,
        order: this.order
      })
    },

    handleWidgetUpdate (data) {
      this.setResponse(data.response)

      this.$emit('associateGroupUpdate', {
          response: this.getResponse(),
          order: this.order
        })
    },

    handleAssociationsLimit () {
      this.$emit('associateGroupAssociationsLimit')
    }
  },

  created () {
    try {
      if (typeof this.cardinality === 'undefined') {
        throw new QtiValidationException('Undefined qti-associate-interaction cardinality')
      }

      if ((this.cardinality !== 'single') && (this.cardinality !== 'multiple')) {
        throw new QtiValidationException('qti-associate-interaction cardinality must be "single" or "multiple"')
      }

      this.isShuffle = this.shuffle === 'true' ? true : false

      this.validateChildren()
    } catch (err) {
      this.isQtiValid = false
      console.log('[QtiAssociateInteraction][ValidationError]', err.name, err.message)
      throw new QtiValidationException(err.message)
    }
  },

  mounted () {
    if (this.isQtiValid) {
      try {
        this.processChildren()
        this.processGroupUI(this.priorState === null ? null : this.priorState.value)
      } catch (err) {
        this.isQtiValid = false
        if (err.name === 'QtiValidationException') {
          console.log('[QtiAssociateInteraction][ValidationException]', err.message)
          throw new QtiValidationException(err.message)
        } else if (err.name === 'QtiEvaluationException') {
          console.log('[QtiAssociateInteraction][EvaluationException]', err.message)
          throw new QtiEvaluationException(err.message)
        }
      }
    }
  },

  beforeUnmount () {
    if (this.associable !== null) {
      this.associable.destroy()
      this.associable = null
    }
  }
}
</script>

<style>
.qti-associate-group-wrapper {
  display: block;
  width: 100%;
  margin: .75rem 0;
}

ul.qti-associate-choice-list {
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
  list-style: none;
  margin: .75rem 0;
  padding: .5rem;
  border: 1px solid var(--background);
  border-radius: .25rem;
}

ul.qti-associate-choice-list > li.qti-simple-associable-choice {
  display: inline-flex;
  align-items: stretch;
  min-width: 8rem;
  max-width: 100%;
  border: 1px solid var(--ea-button-secondary-bgc);
  border-radius: .25rem;
  background: var(--background);
  color: var(--foreground);
  cursor: pointer;
}

ul.qti-associate-choice-list > li.qti-simple-associable-choice:focus {
  outline: 2px solid var(--ea-button-secondary-bgc);
  outline-offset: 2px;
}

ul.qti-associate-choice-list > li.qti-simple-associable-choice.selected {
  background: var(--well-bg);
  border-color: var(--foreground);
}

ul.qti-associate-choice-list > li.qti-simple-associable-choice.associated {
  box-shadow: inset 0 0 0 1px var(--ea-button-secondary-bgc);
}

ul.qti-associate-choice-list > li.qti-simple-associable-choice.disabled {
  cursor: default;
  opacity: .65;
}

ul.qti-associate-choice-list .choice-description {
  width: 100%;
  padding: .5rem .75rem;
}

ul.qti-associate-pair-list {
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
  list-style: none;
  margin: .75rem 0;
  padding: 0;
}

ul.qti-associate-pair-list:empty {
  display: none;
}

ul.qti-associate-pair-list > li {
  display: inline-flex;
  align-items: center;
  gap: .35rem;
  max-width: 100%;
  padding: .35rem;
  color: var(--foreground);
  background: var(--well-bg);
  border: 1px solid var(--ea-button-secondary-bgc);
  border-radius: .25rem;
}

ul.qti-associate-pair-list .qti-associate-pair-text {
  overflow-wrap: anywhere;
}

ul.qti-associate-pair-list button {
  border: 1px solid var(--ea-button-secondary-bgc);
  border-radius: .25rem;
  background: var(--background);
  color: var(--foreground);
  padding: .15rem .35rem;
}
</style>
